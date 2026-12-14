// app/tabs/SearchScreen.tsx — Tìm kiếm mọi thứ trong app
//
// Dữ liệu tải MỘT lần (GET /api/search/corpus + tin tức + danh sách chức
// năng), rồi tìm ngay trên máy bằng utils/search.ts: gõ tới đâu ra kết quả
// tới đó, không chờ mạng.

import AsyncStorage from '@react-native-async-storage/async-storage';
import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import * as WebBrowser from 'expo-web-browser';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
    ActivityIndicator,
    Keyboard,
    Platform,
    ScrollView,
    Text,
    TextInput,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles } from '../../a_styles/style_search';
import { API_URL } from '../../config/api';
import { FEATURES } from '../../constants/features';
import { useAuth } from '../../contexts/AuthContext';
import { goBackOr } from '../../utils/confirm';
import { buildIndex, groupHits, search, type DocType, type SearchDoc, type SearchHit, type SearchIndex } from '../../utils/search';

// ===================== Hiển thị theo loại =====================

const TYPE_META: Record<DocType, { label: string; icon: any; color: string }> = {
    feature: { label: 'Chức năng', icon: 'apps-outline', color: '#214D8A' },
    course: { label: 'Môn học', icon: 'book-outline', color: '#4F7BFF' },
    session: { label: 'Buổi học sắp tới', icon: 'calendar-outline', color: '#13a8a8' },
    exam: { label: 'Lịch thi', icon: 'school-outline', color: '#d4380d' },
    grade: { label: 'Điểm', icon: 'document-text-outline', color: '#FF8A4C' },
    curriculum: { label: 'Chương trình khung', icon: 'git-branch-outline', color: '#722ed1' },
    lecturer: { label: 'Giảng viên', icon: 'person-outline', color: '#08979c' },
    invoice: { label: 'Học phí', icon: 'card-outline', color: '#d46b08' },
    notification: { label: 'Thông báo', icon: 'notifications-outline', color: '#c41d7f' },
    news: { label: 'Tin tức', icon: 'newspaper-outline', color: '#5b6b85' },
};

const SUGGESTED = ['Lịch ngày mai', 'Lịch thi', 'Học phí', 'Môn trượt', 'Thứ 2', 'Đổi mật khẩu'];

const RECENT_KEY = 'search:recent';
const MAX_RECENT = 8;

// Dữ liệu dùng lại trong phiên: mở lại màn tìm kiếm là có ngay, rồi làm mới ngầm
let cachedDocs: SearchDoc[] | null = null;
let cachedFor: string | null = null;

// ===================== Tô đậm chữ khớp =====================

function Highlighted({ text, ranges, style }: { text: string; ranges: [number, number][]; style: any }) {
    if (!ranges.length) return <Text style={style} numberOfLines={2}>{text}</Text>;
    const parts: { t: string; on: boolean }[] = [];
    let at = 0;
    for (const [s, e] of [...ranges].sort((a, b) => a[0] - b[0])) {
        if (s < at) continue;
        if (s > at) parts.push({ t: text.slice(at, s), on: false });
        parts.push({ t: text.slice(s, e), on: true });
        at = e;
    }
    if (at < text.length) parts.push({ t: text.slice(at), on: false });
    return (
        <Text style={style} numberOfLines={2}>
            {parts.map((p, i) => (
                <Text key={i} style={p.on ? styles.mark : undefined}>
                    {p.t}
                </Text>
            ))}
        </Text>
    );
}

// ===================== Màn hình =====================

export default function SearchScreen() {
    const { token, user } = useAuth();
    const inputRef = useRef<TextInput>(null);

    const [query, setQuery] = useState('');
    const [docs, setDocs] = useState<SearchDoc[] | null>(cachedDocs);
    const [loading, setLoading] = useState(!cachedDocs);
    const [offline, setOffline] = useState(false);
    const [recent, setRecent] = useState<string[]>([]);
    const [type, setType] = useState<DocType | 'all'>('all');

    // ---------- Tải dữ liệu ----------

    const load = useCallback(async () => {
        if (!token) return;
        const featureDocs: SearchDoc[] = FEATURES.map((f) => ({
            id: `feature:${f.key}`,
            type: 'feature',
            title: f.title,
            subtitle: f.desc,
            keywords: [f.key],
            link: f.href,
        }));

        const headers = { 'Content-Type': 'application/json', Authorization: `Bearer ${token}` };
        const [corpus, news] = await Promise.allSettled([
            fetch(`${API_URL}/search/corpus`, { headers }).then((r) => r.json()),
            fetch(`${API_URL}/news`).then((r) => r.json()),
        ]);

        const server: SearchDoc[] =
            corpus.status === 'fulfilled' && corpus.value?.success ? corpus.value.data : [];
        const newsList: any[] =
            news.status === 'fulfilled'
                ? Array.isArray(news.value)
                    ? news.value
                    : news.value?.data || news.value?.news || []
                : [];
        const newsDocs: SearchDoc[] = newsList
            .filter((n) => n?.title)
            .slice(0, 60)
            .map((n, i) => ({
                id: `news:${n._id || n.id || i}`,
                type: 'news',
                title: String(n.title),
                subtitle: String(n.description || '').slice(0, 140),
                url: n.url,
            }));

        setOffline(corpus.status !== 'fulfilled' || !corpus.value?.success);
        const all = [...featureDocs, ...server, ...newsDocs];
        cachedDocs = all;
        cachedFor = String(user?._id || user?.id || '');
        setDocs(all);
        setLoading(false);
    }, [token, user?._id, user?.id]);

    useEffect(() => {
        // Đổi tài khoản thì bỏ dữ liệu cũ của người trước
        if (cachedFor && cachedFor !== String(user?._id || user?.id || '')) {
            cachedDocs = null;
            setDocs(null);
            setLoading(true);
        }
        load();
    }, [load, user?._id, user?.id]);

    useEffect(() => {
        AsyncStorage.getItem(RECENT_KEY)
            .then((v) => setRecent(v ? JSON.parse(v) : []))
            .catch(() => {});
        const t = setTimeout(() => inputRef.current?.focus(), Platform.OS === 'android' ? 250 : 50);
        return () => clearTimeout(t);
    }, []);

    const index: SearchIndex | null = useMemo(() => (docs ? buildIndex(docs) : null), [docs]);

    const result = useMemo(
        () => (index && query.trim() ? search(index, query, { limit: 60 }) : null),
        [index, query]
    );

    const counts = useMemo(() => {
        const m = new Map<DocType, number>();
        for (const h of result?.hits || []) m.set(h.doc.type, (m.get(h.doc.type) || 0) + 1);
        return m;
    }, [result]);

    // Bộ lọc đang chọn mà kết quả mới không còn loại đó thì quay về Tất cả
    useEffect(() => {
        if (type !== 'all' && !counts.has(type)) setType('all');
    }, [counts, type]);

    const groups = useMemo(() => {
        const hits = (result?.hits || []).filter((h) => type === 'all' || h.doc.type === type);
        return groupHits(hits);
    }, [result, type]);

    // ---------- Hành động ----------

    const remember = (q: string) => {
        const v = q.trim();
        if (!v) return;
        const next = [v, ...recent.filter((r) => r.toLowerCase() !== v.toLowerCase())].slice(0, MAX_RECENT);
        setRecent(next);
        AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
    };

    const forget = (q: string) => {
        const next = recent.filter((r) => r !== q);
        setRecent(next);
        AsyncStorage.setItem(RECENT_KEY, JSON.stringify(next)).catch(() => {});
    };

    const open = (h: SearchHit) => {
        remember(query);
        Keyboard.dismiss();
        const url = h.doc.url as string | undefined;
        if (h.doc.type === 'news' && url) {
            WebBrowser.openBrowserAsync(url).catch(() => {});
            return;
        }
        if (h.doc.link) router.push(h.doc.link as any);
    };

    const usePhrase = (q: string) => {
        setQuery(q);
        inputRef.current?.focus();
    };

    // ---------- Giao diện ----------

    const total = result?.hits.length ?? 0;

    return (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={styles.container}>
                {/* Thanh tìm kiếm */}
                <View style={styles.bar}>
                    <TouchableOpacity onPress={() => goBackOr('/tabs/HomeScreen')} hitSlop={10}>
                        <Ionicons name="arrow-back" size={24} color="#fff" />
                    </TouchableOpacity>
                    <View style={styles.inputWrap}>
                        <Ionicons name="search" size={18} color="#8a94a6" />
                        <TextInput
                            ref={inputRef}
                            style={styles.input}
                            value={query}
                            onChangeText={setQuery}
                            placeholder="Môn học, lịch, điểm, phòng, giảng viên…"
                            placeholderTextColor="#9aa4b5"
                            returnKeyType="search"
                            onSubmitEditing={() => remember(query)}
                            autoCorrect={false}
                            autoCapitalize="none"
                        />
                        {query ? (
                            <TouchableOpacity onPress={() => setQuery('')} hitSlop={10}>
                                <Ionicons name="close-circle" size={18} color="#b0b8c6" />
                            </TouchableOpacity>
                        ) : null}
                    </View>
                </View>

                {/* Lọc theo loại — chỉ hiện khi có kết quả */}
                {result && total > 0 ? (
                    <View>
                        <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.filters} keyboardShouldPersistTaps="handled">
                            {(['all', ...counts.keys()] as (DocType | 'all')[]).map((k) => {
                                const active = type === k;
                                const n = k === 'all' ? total : counts.get(k) || 0;
                                return (
                                    <TouchableOpacity key={k} style={[styles.chip, active && styles.chipActive]} onPress={() => setType(k)}>
                                        <Text style={[styles.chipText, active && styles.chipTextActive]}>
                                            {k === 'all' ? 'Tất cả' : TYPE_META[k].label} {n}
                                        </Text>
                                    </TouchableOpacity>
                                );
                            })}
                        </ScrollView>
                    </View>
                ) : null}

                <ScrollView style={{ flex: 1 }} contentContainerStyle={styles.scroll} keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag">
                    {loading ? (
                        <View style={styles.center}>
                            <ActivityIndicator color="#214D8A" />
                            <Text style={styles.centerText}>Đang chuẩn bị dữ liệu tìm kiếm…</Text>
                        </View>
                    ) : !query.trim() ? (
                        <>
                            {recent.length ? (
                                <View style={styles.block}>
                                    <View style={styles.blockHead}>
                                        <Text style={styles.blockTitle}>Tìm gần đây</Text>
                                        <TouchableOpacity
                                            onPress={() => {
                                                setRecent([]);
                                                AsyncStorage.removeItem(RECENT_KEY).catch(() => {});
                                            }}
                                        >
                                            <Text style={styles.blockAction}>Xoá hết</Text>
                                        </TouchableOpacity>
                                    </View>
                                    {recent.map((r) => (
                                        <View key={r} style={styles.recentRow}>
                                            <TouchableOpacity style={styles.recentMain} onPress={() => usePhrase(r)}>
                                                <Ionicons name="time-outline" size={17} color="#8a94a6" />
                                                <Text style={styles.recentText} numberOfLines={1}>
                                                    {r}
                                                </Text>
                                            </TouchableOpacity>
                                            <TouchableOpacity onPress={() => forget(r)} hitSlop={10}>
                                                <Ionicons name="close" size={16} color="#b0b8c6" />
                                            </TouchableOpacity>
                                        </View>
                                    ))}
                                </View>
                            ) : null}

                            <View style={styles.block}>
                                <Text style={styles.blockTitle}>Thử tìm</Text>
                                <View style={styles.suggestWrap}>
                                    {SUGGESTED.map((s) => (
                                        <TouchableOpacity key={s} style={styles.suggest} onPress={() => usePhrase(s)}>
                                            <Text style={styles.suggestText}>{s}</Text>
                                        </TouchableOpacity>
                                    ))}
                                </View>
                                <Text style={styles.tip}>
                                    Mẹo: gõ không dấu, viết tắt ("ctdl", "lthdt"), mã môn, số phòng, hay "t5" để xem lịch thứ Năm đều được.
                                </Text>
                            </View>
                            {offline ? <Text style={styles.offline}>Không kết nối được máy chủ — chỉ tìm được chức năng.</Text> : null}
                        </>
                    ) : (
                        <>
                            {result?.corrected ? (
                                <TouchableOpacity style={styles.didYouMean} onPress={() => usePhrase(result.corrected!)}>
                                    <Ionicons name="sparkles-outline" size={15} color="#214D8A" />
                                    <Text style={styles.didYouMeanText}>
                                        Có phải bạn muốn tìm: <Text style={styles.didYouMeanQ}>{result.corrected}</Text>
                                    </Text>
                                </TouchableOpacity>
                            ) : null}

                            {total === 0 ? (
                                <View style={styles.center}>
                                    <Ionicons name="search-outline" size={36} color="#c8ccd4" />
                                    <Text style={styles.centerText}>Không tìm thấy "{query.trim()}"</Text>
                                    <Text style={styles.centerSub}>Thử từ khác ngắn hơn, hoặc gõ mã môn</Text>
                                </View>
                            ) : (
                                groups.map((g) => (
                                    <View key={g.type} style={styles.group}>
                                        <Text style={styles.groupTitle}>{TYPE_META[g.type].label}</Text>
                                        <View style={styles.groupCard}>
                                            {g.hits.slice(0, type === 'all' ? 5 : 60).map((h, i) => {
                                                const meta = TYPE_META[h.doc.type];
                                                return (
                                                    <TouchableOpacity
                                                        key={h.doc.id}
                                                        style={[styles.row, i > 0 && styles.rowBorder]}
                                                        onPress={() => open(h)}
                                                        activeOpacity={0.6}
                                                    >
                                                        <View style={[styles.rowIcon, { backgroundColor: `${meta.color}1A` }]}>
                                                            <Ionicons name={meta.icon} size={17} color={meta.color} />
                                                        </View>
                                                        <View style={styles.rowBody}>
                                                            <Highlighted text={h.doc.title} ranges={h.highlights} style={styles.rowTitle} />
                                                            {h.doc.subtitle ? (
                                                                <Text style={styles.rowSub} numberOfLines={1}>
                                                                    {h.doc.subtitle}
                                                                </Text>
                                                            ) : null}
                                                        </View>
                                                        <Ionicons
                                                            name={h.doc.type === 'news' ? 'open-outline' : 'chevron-forward'}
                                                            size={16}
                                                            color="#c8ccd4"
                                                        />
                                                    </TouchableOpacity>
                                                );
                                            })}
                                            {type === 'all' && g.hits.length > 5 ? (
                                                <TouchableOpacity style={[styles.row, styles.rowBorder, styles.more]} onPress={() => setType(g.type)}>
                                                    <Text style={styles.moreText}>Xem thêm {g.hits.length - 5} kết quả</Text>
                                                </TouchableOpacity>
                                            ) : null}
                                        </View>
                                    </View>
                                ))
                            )}
                            {total > 0 ? (
                                <Text style={styles.footer}>
                                    {total} kết quả · {result?.tookMs ?? 0} ms
                                </Text>
                            ) : null}
                        </>
                    )}
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}
