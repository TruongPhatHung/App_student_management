// app/tabs/NewsScreen.tsx — Tin tức của trường

import { API_URL } from '@/config/api';
import { Ionicons } from '@expo/vector-icons';
import { useCallback, useEffect, useState } from 'react';
import {
    ActivityIndicator,
    FlatList,
    Image,
    Linking,
    RefreshControl,
    StyleSheet,
    Text,
    TouchableOpacity,
    View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { styles as globalStyles } from '../../a_styles/style_student_info';
import AppHeader from '../../components/AppHeader';
import { SHADOW } from '../../utils/shadow';

interface NewsItem {
    _id?: string;
    id?: string;
    title?: string;
    description?: string;
    image?: string;
    url?: string;
    publishedAt?: string;
}

/** '2026-09-18T...' -> '18/09/2026'. Trả nguyên chuỗi nếu không đọc được. */
const formatDate = (v?: string): string => {
    if (!v) return '';
    const d = new Date(v);
    if (Number.isNaN(d.getTime())) return v;
    return d.toLocaleDateString('vi-VN', {
        day: '2-digit',
        month: '2-digit',
        year: 'numeric',
    });
};

export default function NewsScreen() {
    const [news, setNews] = useState<NewsItem[]>([]);
    const [loading, setLoading] = useState(true);
    const [refreshing, setRefreshing] = useState(false);
    const [error, setError] = useState('');

    const fetchNews = useCallback(async () => {
        try {
            setError('');
            const res = await fetch(`${API_URL}/news`);
            if (!res.ok) throw new Error(`HTTP ${res.status}`);

            const data = await res.json();
            // Backend có nơi trả mảng trần, có nơi bọc trong { data: [...] }
            setNews(Array.isArray(data) ? data : data?.data || []);
        } catch (err: any) {
            console.log('[News] lỗi:', err?.message);
            setError('Không tải được tin tức. Kiểm tra kết nối rồi thử lại.');
            setNews([]);
        } finally {
            setLoading(false);
            setRefreshing(false);
        }
    }, []);

    useEffect(() => {
        fetchNews();
    }, [fetchNews]);

    const openLink = async (url?: string) => {
        if (!url) return;
        const ok = await Linking.canOpenURL(url).catch(() => false);
        if (ok) Linking.openURL(url);
    };

    // Header dựng một lần ở đây, dùng cho cả ba trạng thái — tải, lỗi và
    // có dữ liệu. Bản cũ trả về View trần khi đang tải nên màn nhảy:
    // lúc tải không có header, tải xong header mới hiện ra.
    const frame = (children: React.ReactNode) => (
        <SafeAreaView style={styles.safeTop} edges={['top']}>
            <View style={globalStyles.container}>
                <AppHeader title="Tin tức" backFallback="/tabs/AllFeaturesScreen" />
                {children}
            </View>
        </SafeAreaView>
    );

    if (loading) {
        return frame(
            <View style={styles.centerBox}>
                <ActivityIndicator size="large" color="#214D8A" />
                <Text style={styles.centerText}>Đang tải tin tức...</Text>
            </View>
        );
    }

    if (error) {
        return frame(
            <View style={styles.centerBox}>
                <Ionicons name="cloud-offline-outline" size={52} color="#c3d0e4" />
                <Text style={styles.errorText}>{error}</Text>
                <TouchableOpacity
                    style={styles.retryButton}
                    onPress={() => {
                        setLoading(true);
                        fetchNews();
                    }}
                >
                    <Ionicons name="refresh" size={16} color="#fff" />
                    <Text style={styles.retryText}>Thử lại</Text>
                </TouchableOpacity>
            </View>
        );
    }

    return frame(
        <FlatList
            style={{ flex: 1 }}
            contentContainerStyle={styles.listContent}
            data={news}
            keyExtractor={(item, index) => String(item._id || item.id || index)}
            refreshControl={
                <RefreshControl
                    refreshing={refreshing}
                    onRefresh={() => {
                        setRefreshing(true);
                        fetchNews();
                    }}
                />
            }
            ListEmptyComponent={
                <View style={styles.centerBox}>
                    <Ionicons name="newspaper-outline" size={52} color="#c3d0e4" />
                    <Text style={styles.centerText}>Chưa có tin tức nào</Text>
                </View>
            }
            renderItem={({ item }) => (
                <TouchableOpacity
                    style={styles.newsCard}
                    activeOpacity={0.85}
                    onPress={() => openLink(item.url)}
                >
                    {item.image ? (
                        <Image source={{ uri: item.image }} style={styles.newsImage} />
                    ) : (
                        <View style={[styles.newsImage, styles.newsImagePlaceholder]}>
                            <Ionicons name="image-outline" size={26} color="#c3d0e4" />
                        </View>
                    )}

                    <View style={styles.newsContent}>
                        <Text numberOfLines={2} style={styles.newsTitle}>
                            {item.title || 'Không có tiêu đề'}
                        </Text>

                        {item.description ? (
                            <Text numberOfLines={2} style={styles.newsDescription}>
                                {item.description}
                            </Text>
                        ) : null}

                        <View style={styles.newsFooter}>
                            <Text style={styles.newsDate}>{formatDate(item.publishedAt)}</Text>
                            {item.url ? (
                                <View style={styles.newsLink}>
                                    <Text style={styles.newsLinkText}>Xem thêm</Text>
                                    <Ionicons name="chevron-forward" size={13} color="#214D8A" />
                                </View>
                            ) : null}
                        </View>
                    </View>
                </TouchableOpacity>
            )}
        />
    );
}

const styles = StyleSheet.create({
    // Chỉ lộ ra ở dải phía trên nốt ruồi, mang màu header
    safeTop: { flex: 1, backgroundColor: '#214D8A' },

    listContent: { padding: 14, paddingBottom: 26 },

    centerBox: {
        flex: 1,
        alignItems: 'center',
        justifyContent: 'center',
        padding: 30,
        gap: 10,
        minHeight: 260,
    },
    centerText: { fontSize: 13.5, color: '#8a94a6' },
    errorText: { fontSize: 13.5, color: '#a8071a', textAlign: 'center', lineHeight: 20 },

    retryButton: {
        flexDirection: 'row',
        alignItems: 'center',
        gap: 6,
        backgroundColor: '#214D8A',
        paddingHorizontal: 18,
        paddingVertical: 10,
        borderRadius: 22,
        marginTop: 4,
    },
    retryText: { color: '#fff', fontSize: 13.5, fontWeight: '700' },

    newsCard: {
        flexDirection: 'row',
        backgroundColor: '#fff',
        marginBottom: 12,
        padding: 12,
        borderRadius: 16,
        ...SHADOW.card,
    },
    newsImage: {
        width: 88,
        height: 88,
        borderRadius: 12,
        backgroundColor: '#f0f2f6',
    },
    newsImagePlaceholder: { alignItems: 'center', justifyContent: 'center' },

    newsContent: { flex: 1, marginLeft: 12, justifyContent: 'space-between' },
    newsTitle: { fontSize: 14.5, fontWeight: '700', color: '#1a1a2e', lineHeight: 20 },
    newsDescription: { marginTop: 4, color: '#5b6b85', fontSize: 12.5, lineHeight: 17 },

    newsFooter: {
        flexDirection: 'row',
        justifyContent: 'space-between',
        alignItems: 'center',
        marginTop: 9,
    },
    newsDate: { color: '#8a94a6', fontSize: 11 },
    newsLink: { flexDirection: 'row', alignItems: 'center', gap: 2 },
    newsLinkText: { color: '#214D8A', fontSize: 12, fontWeight: '700' },
});