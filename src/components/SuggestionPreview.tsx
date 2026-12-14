// components/SuggestionPreview.tsx — Thẻ "Gợi ý cho bạn" trên trang chủ
//
// Tự tải dữ liệu, hiện tối đa 3 gợi ý quan trọng nhất, bấm vào để mở trang
// Gợi ý đầy đủ. Lỗi mạng thì tự ẩn — không làm hỏng trang chủ.

import { Ionicons } from '@expo/vector-icons';
import { router } from 'expo-router';
import { useEffect, useState } from 'react';
import { Text, TouchableOpacity, View, type StyleProp, type ViewStyle } from 'react-native';
import { styles } from '../a_styles/style_suggestions';
import { useAuth } from '../contexts/AuthContext';
import { fetchRecommendations, PRIORITY, type Suggestion } from '../utils/recommendations';

const FULL_PAGE = '/tabs/SuggestionsScreen';

export default function SuggestionPreview({ style, limit = 3 }: { style?: StyleProp<ViewStyle>; limit?: number }) {
    const { token } = useAuth();
    const [items, setItems] = useState<Suggestion[] | null>(null);
    const [failed, setFailed] = useState(false);

    useEffect(() => {
        if (!token) return;
        let alive = true;
        fetchRecommendations(token)
            .then((d) => alive && setItems(d.suggestions))
            .catch(() => alive && setFailed(true));
        return () => {
            alive = false;
        };
    }, [token]);

    if (failed) return null;

    const urgent = (items || []).filter((s) => s.priority === 'high').length;
    const top = (items || []).slice(0, limit);

    return (
        <TouchableOpacity style={[styles.previewCard, style]} activeOpacity={0.85} onPress={() => router.push(FULL_PAGE as any)}>
            <View style={styles.previewHead}>
                <View style={styles.previewTitleRow}>
                    <Ionicons name="sparkles" size={17} color="#214D8A" />
                    <Text style={styles.previewTitle}>Gợi ý cho bạn</Text>
                    {urgent > 0 ? (
                        <View style={[styles.previewBadge, { backgroundColor: PRIORITY.high.color }]}>
                            <Text style={styles.previewBadgeText}>{urgent}</Text>
                        </View>
                    ) : null}
                </View>
                <Text style={styles.previewAll}>Xem tất cả ›</Text>
            </View>

            {items === null
                ? [0, 1].map((i) => <View key={i} style={[styles.previewSkeleton, { width: i ? '60%' : '85%' }]} />)
                : top.map((s, i) => {
                      const p = PRIORITY[s.priority];
                      return (
                          <View key={s.id} style={[styles.previewItem, i > 0 && styles.previewItemBorder]}>
                              <View style={[styles.previewIcon, { backgroundColor: p.bg }]}>
                                  <Ionicons name={s.icon as any} size={16} color={p.color} />
                              </View>
                              <Text style={styles.previewText} numberOfLines={2}>
                                  {s.title}
                              </Text>
                          </View>
                      );
                  })}
        </TouchableOpacity>
    );
}