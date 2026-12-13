// app/tabs/NotificationScreen.tsx — Thông báo của sinh viên
//
// Thông báo tới từ hai nguồn: admin gửi (thông báo chung, theo lớp, theo
// ngành) và hệ thống tự gửi (đổi lịch/nghỉ học, học phí, cấm thi...).
// Bấm vào một thông báo: đánh dấu đã đọc và mở màn hình liên quan.
// Nhấn giữ: xoá.

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { ActivityIndicator, FlatList, RefreshControl, ScrollView, Text, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_notifications';
import AppHeader from '../../components/AppHeader';
import { useAuth } from '../../contexts/AuthContext';
import { confirmAction, notify } from '../../utils/confirm';
import {
    CATEGORY_META,
    decUnread,
    notiApi,
    setUnread,
    timeAgo,
    type NotiCategory,
    type NotificationItem,
} from '../../utils/notifications';

type Tab = 'all' | 'unread';

const dayLabel = (iso: string): string => {
    const d = new Date(iso);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    const that = new Date(d);
    that.setHours(0, 0, 0, 0);
    const diff = Math.round((today.getTime() - that.getTime()) / 86400000);
    if (diff <= 0) return 'Hôm nay';
    if (diff === 1) return 'Hôm qua';
    if (diff < 7) return 'Tuần này';
    return 'Trước đó';
};

export default function NotificationScreen() {
    const { token } = useAuth();
    const [items, setItems] = useState<NotificationItem[]>([]);
    const [unread, setUnreadLocal] = useState(0);
    const [cursor, setCursor] = useState<string | null>(null);
    const [loading, setLoading] = useState(true);
    const [loadingMore, setLoadingMore] = useState(false);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');
    const [tab, setTab] = useState<Tab>('all');
    const [category, setCategory] = useState<NotiCategory | null>(null);
    const [expanded, setExpanded] = useState<string | null>(null);
    const reqId = useRef(0);

    const query = useCallback(
        (before?: string | null) => {
            const p = new URLSearchParams({ limit: '20' });
            if (tab === 'unread') p.set('unread', '1');
            if (category) p.set('category', category);
            if (before) p.set('before', before);
            return `?${p.toString()}`;
        },
        [tab, category]
    );

    const load = useCallback(async () => {
        if (!token) return;
        const id = ++reqId.current;
        try {
            setError('');
            const r = await notiApi<{ data: NotificationItem[]; unread: number; nextCursor: string | null }>(query(), token);
            if (id !== reqId.current) return; // đã đổi bộ lọc trong lúc chờ
            setItems(r.data);
            setCursor(r.nextCursor);
            setUnreadLocal(r.unread);
            setUnread(r.unread);
        } catch (e: any) {
            if (id === reqId.current) setError(e.message || 'Không tải được thông báo');
        } finally {
            if (id === reqId.current) {
                setLoading(false);
                setRefreshing(false);
            }
        }
    }, [token, query]);

    useEffect(() => {
        setLoading(true);
        load();
    }, [load]);

    const loadMore = async () => {
        if (!cursor || loadingMore || !token) return;
        setLoadingMore(true);
        try {
            const r = await notiApi<{ data: NotificationItem[]; nextCursor: string | null }>(query(cursor), token);
            setItems((cur) => [...cur, ...r.data.filter((n) => !cur.some((c) => c._id === n._id))]);
            setCursor(r.nextCursor);
        } catch {
            // giữ nguyên, kéo xuống lần nữa sẽ thử lại
        } finally {
            setLoadingMore(false);
        }
    };

    // ---------- Hành động ----------

    const markRead = (n: NotificationItem) => {
        if (n.readAt) return;
        const now = new Date().toISOString();
        setItems((cur) =>
            tab === 'unread' ? cur.filter((x) => x._id !== n._id) : cur.map((x) => (x._id === n._id ? { ...x, readAt: now } : x))
        );
        setUnreadLocal((u) => Math.max(0, u - 1));
        decUnread();
        notiApi(`/${n._id}/read`, token, { method: 'PATCH' }).catch(() => {});
    };

    const openItem = (n: NotificationItem) => {
        markRead(n);
        if (n.link) router.push(n.link as any);
        else setExpanded((cur) => (cur === n._id ? null : n._id));
    };

    const markAll = async () => {
        if (!unread) return;
        try {
            await notiApi('/read-all', token, { method: 'PATCH' });
            const now = new Date().toISOString();
            setItems((cur) => (tab === 'unread' ? [] : cur.map((x) => (x.readAt ? x : { ...x, readAt: now }))));
            setUnreadLocal(0);
            setUnread(0);
        } catch (e: any) {
            notify('Không cập nhật được', e.message);
        }
    };

    const remove = async (n: NotificationItem) => {
        const ok = await confirmAction('Xoá thông báo', `Xoá "${n.title}"?`, 'Xoá', 'Huỷ');
        if (!ok) return;
        setItems((cur) => cur.filter((x) => x._id !== n._id));
        if (!n.readAt) {
            setUnreadLocal((u) => Math.max(0, u - 1));
            decUnread();
        }
        notiApi(`/${n._id}`, token, { method: 'DELETE' }).catch(() => {});
    };

    // ---------- Giao diện ----------

    const rows = useMemo(() => {
        let last = '';
        return items.map((n) => {
            const label = dayLabel(n.createdAt);
            const header = label !== last ? label : null;
            last = label;
            return { n, header };
        });
    }, [items]);

    const renderItem = ({ item }: { item: { n: NotificationItem; header: string | null } }) => {
        const { n, header } = item;
        const meta = CATEGORY_META[n.category] || CATEGORY_META.announcement;
        const isOpen = expanded === n._id;
        return (
            <View>
                {header ? <Text style={styles.dayHeader}>{header}</Text> : null}
                <TouchableOpacity
                    style={[styles.item, !n.readAt && styles.itemUnread]}
                    activeOpacity={0.7}
                    onPress={() => openItem(n)}
                    onLongPress={() => remove(n)}
                    delayLongPress={350}
                >
                    <View style={[styles.icon, { backgroundColor: `${meta.color}1A` }]}>
                        <Ionicons name={meta.icon} size={19} color={meta.color} />
                    </View>
                    <View style={styles.body}>
                        <View style={styles.titleRow}>
                            {n.priority === 'high' ? (
                                <View style={styles.important}>
                                    <Text style={styles.importantText}>Quan trọng</Text>
                                </View>
                            ) : null}
                            <Text style={[styles.title, !n.readAt && styles.titleUnread]} numberOfLines={2}>
                                {n.title}
                            </Text>
                        </View>
                        {n.body ? (
                            <Text style={styles.text} numberOfLines={isOpen ? undefined : 3}>
                                {n.body}
                            </Text>
                        ) : null}
                        <View style={styles.meta}>
                            <Text style={styles.metaText}>
                                {meta.label} · {timeAgo(n.createdAt)}
                                {n.sender?.fullName ? ` · ${n.sender.fullName}` : ''}
                            </Text>
                            {n.link ? <Ionicons name="chevron-forward" size={14} color="#b0b8c6" /> : null}
                        </View>
                    </View>
                    {!n.readAt ? <View style={styles.dot} /> : null}
                </TouchableOpacity>
            </View>
        );
    };

    const categories = Object.keys(CATEGORY_META) as NotiCategory[];

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                <AppHeader
                    title="Thông báo"
                    subtitle={unread > 0 ? `${unread} chưa đọc` : 'Đã đọc hết'}
                    backFallback="/tabs/HomeScreen"
                    actions={unread > 0 ? [{ icon: 'checkmark-done-outline', onPress: markAll }] : []}
                />

                <View style={styles.tabs}>
                    {(['all', 'unread'] as Tab[]).map((t) => (
                        <TouchableOpacity key={t} style={[styles.tab, tab === t && styles.tabActive]} onPress={() => setTab(t)}>
                            <Text style={[styles.tabText, tab === t && styles.tabTextActive]}>
                                {t === 'all' ? 'Tất cả' : `Chưa đọc${unread ? ` (${unread})` : ''}`}
                            </Text>
                        </TouchableOpacity>
                    ))}
                </View>

                <View>
                    <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.chips}>
                        <TouchableOpacity style={[styles.chip, !category && styles.chipActive]} onPress={() => setCategory(null)}>
                            <Text style={[styles.chipText, !category && styles.chipTextActive]}>Mọi loại</Text>
                        </TouchableOpacity>
                        {categories.map((c) => (
                            <TouchableOpacity key={c} style={[styles.chip, category === c && styles.chipActive]} onPress={() => setCategory(category === c ? null : c)}>
                                <Text style={[styles.chipText, category === c && styles.chipTextActive]}>{CATEGORY_META[c].label}</Text>
                            </TouchableOpacity>
                        ))}
                    </ScrollView>
                </View>

                {loading ? (
                    <View style={styles.center}>
                        <ActivityIndicator size="large" color="#214D8A" />
                    </View>
                ) : error && !items.length ? (
                    <View style={styles.center}>
                        <Ionicons name="cloud-offline-outline" size={38} color="#b0b8c6" />
                        <Text style={styles.errorText}>{error}</Text>
                        <TouchableOpacity style={styles.retry} onPress={() => { setLoading(true); load(); }}>
                            <Text style={styles.retryText}>Thử lại</Text>
                        </TouchableOpacity>
                    </View>
                ) : (
                    <FlatList
                        data={rows}
                        keyExtractor={(r) => r.n._id}
                        renderItem={renderItem}
                        contentContainerStyle={styles.list}
                        onEndReached={loadMore}
                        onEndReachedThreshold={0.4}
                        refreshControl={<RefreshControl refreshing={refreshing} onRefresh={() => { setRefreshing(true); load(); }} />}
                        ListEmptyComponent={
                            <View style={styles.center}>
                                <Ionicons name="notifications-off-outline" size={40} color="#c8ccd4" />
                                <Text style={styles.emptyText}>
                                    {tab === 'unread' ? 'Bạn đã đọc hết thông báo' : 'Chưa có thông báo nào'}
                                </Text>
                            </View>
                        }
                        ListFooterComponent={
                            loadingMore ? <ActivityIndicator style={{ marginVertical: 16 }} color="#214D8A" /> : items.length ? <Text style={styles.footer}>Nhấn giữ một thông báo để xoá</Text> : null
                        }
                    />
                )}
            </View>
        </SafeAreaView>
    );
}
