// app/tabs/AllFeaturesScreen.tsx — Tất cả tính năng
//
// Chia nhóm theo mục đích, có ô tìm kiếm không cần gõ dấu.
// Danh sách lấy từ constants/features.ts, dùng chung với trang chủ.

import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useMemo, useState } from 'react';
import { ScrollView, Text, TextInput, TouchableOpacity, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import AppHeader from '../../components/AppHeader';
import {
    CATEGORIES,
    FEATURES,
    searchFeatures,
    type Feature,
} from '../../constants/features';
import { styles } from '../../a_styles/style_all_features';

export default function AllFeaturesScreen() {
    const router = useRouter();
    const [keyword, setKeyword] = useState('');

    const searching = keyword.trim().length > 0;
    const results = useMemo(() => searchFeatures(keyword), [keyword]);

    const go = (href: string) => router.push(href as any);

    /** Ô vuông: icon nền màu nhạt + tên. Dùng trong lưới 4 cột. */
    const renderTile = (f: Feature) => (
        <TouchableOpacity
            key={f.key}
            style={styles.tile}
            activeOpacity={0.7}
            onPress={() => go(f.href)}
        >
            <View style={[styles.tileIcon, { backgroundColor: `${f.color}1A` }]}>
                <Ionicons name={f.icon} size={24} color={f.color} />
            </View>
            <Text style={styles.tileText} numberOfLines={2}>
                {f.title}
            </Text>
        </TouchableOpacity>
    );

    /** Dòng ngang có mô tả. Dùng khi đang tìm kiếm — đọc rõ hơn lưới. */
    const renderRow = (f: Feature) => (
        <TouchableOpacity
            key={f.key}
            style={styles.row}
            activeOpacity={0.7}
            onPress={() => go(f.href)}
        >
            <View style={[styles.rowIcon, { backgroundColor: `${f.color}1A` }]}>
                <Ionicons name={f.icon} size={21} color={f.color} />
            </View>

            <View style={{ flex: 1 }}>
                <Text style={styles.rowTitle}>{f.title}</Text>
                <Text style={styles.rowDesc} numberOfLines={1}>
                    {f.desc}
                </Text>
            </View>

            <Ionicons name="chevron-forward" size={18} color="#c8ccd4" />
        </TouchableOpacity>
    );

    return (
        <SafeAreaView style={styles.safeContainer} edges={['top']}>
            <AppHeader title="Tất cả tính năng" backFallback="/tabs/HomeScreen" />

            <View style={styles.container}>
                {/* Tìm kiếm */}
                <View style={styles.searchWrap}>
                    <Ionicons name="search-outline" size={18} color="#8a94a6" />
                    <TextInput
                        style={styles.searchInput}
                        value={keyword}
                        onChangeText={setKeyword}
                        placeholder="Tìm chức năng… (không cần gõ dấu)"
                        placeholderTextColor="#b0b8c6"
                        autoCapitalize="none"
                        autoCorrect={false}
                        returnKeyType="search"
                    />
                    {searching && (
                        <TouchableOpacity onPress={() => setKeyword('')} hitSlop={8}>
                            <Ionicons name="close-circle" size={18} color="#c8ccd4" />
                        </TouchableOpacity>
                    )}
                </View>

                <ScrollView
                    contentContainerStyle={styles.scrollContent}
                    showsVerticalScrollIndicator={false}
                    keyboardShouldPersistTaps="handled"
                >
                    {searching ? (
                        // ----- Kết quả tìm kiếm: danh sách dọc có mô tả -----
                        <View style={styles.card}>
                            {results.length > 0 ? (
                                results.map(renderRow)
                            ) : (
                                <View style={styles.emptyBox}>
                                    <Ionicons name="search-outline" size={44} color="#d9dde4" />
                                    <Text style={styles.emptyText}>
                                        Không tìm thấy chức năng nào khớp “{keyword.trim()}”
                                    </Text>
                                </View>
                            )}
                        </View>
                    ) : (
                        // ----- Mặc định: chia nhóm, lưới 4 cột -----
                        CATEGORIES.map((cat) => {
                            const items = FEATURES.filter((f) => f.category === cat.key);
                            if (items.length === 0) return null;

                            return (
                                <View key={cat.key} style={styles.section}>
                                    <View style={styles.sectionHeader}>
                                        <Ionicons name={cat.icon} size={15} color="#214D8A" />
                                        <Text style={styles.sectionTitle}>{cat.label}</Text>
                                        <Text style={styles.sectionCount}>{items.length}</Text>
                                    </View>

                                    <View style={styles.grid}>{items.map(renderTile)}</View>
                                </View>
                            );
                        })
                    )}

                    <Text style={styles.footNote}>
                        Chức năng nào chưa mở nghĩa là đang được phát triển.
                    </Text>
                </ScrollView>
            </View>
        </SafeAreaView>
    );
}