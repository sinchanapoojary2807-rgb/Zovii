import { listPaginated, logAdminAction, requireClient, unwrap } from './baseService';

export const couponService = {
  async listCoupons({ page = 1, pageSize = 15, search = '', status = '' } = {}) {
    return listPaginated('coupons', {
      page,
      pageSize,
      orderBy: 'created_at',
      ascending: false,
      applyFilters: (q) => {
        let query = q;
        if (search) query = query.or(`code.ilike.%${search}%,title.ilike.%${search}%`);
        if (status === 'active') query = query.eq('is_active', true);
        if (status === 'inactive') query = query.eq('is_active', false);
        return query;
      },
    });
  },
  async saveCoupon(payload) {
    const client = requireClient();
    const clean = { ...payload, code: String(payload.code).trim().toUpperCase() };
    const op = clean.id
      ? client.from('coupons').update(clean).eq('id', clean.id).select().single()
      : client.from('coupons').insert(clean).select().single();
    const data = unwrap(await op);
    await logAdminAction(clean.id ? 'coupon.update' : 'coupon.create', 'coupons', data.id, `Saved coupon ${data.code}`);
    return data;
  },
  async getCouponDetails(couponId) {
    const client = requireClient();
    const [eligRes, redRes] = await Promise.all([
      client.from('coupon_eligibility').select('*').eq('coupon_id', couponId),
      client
        .from('coupon_redemptions')
        .select('*, orders(order_number), customer_profiles(full_name, email)')
        .eq('coupon_id', couponId)
        .order('redeemed_at', { ascending: false })
        .limit(50),
    ]);
    return {
      eligibility: unwrap(eligRes),
      redemptions: unwrap(redRes),
    };
  },
  async addCouponEligibility({ couponId, targetType, targetId, isExcluded = false }) {
    const client = requireClient();
    return unwrap(
      await client
        .from('coupon_eligibility')
        .upsert({ coupon_id: couponId, target_type: targetType, target_id: targetId, is_excluded: isExcluded }, { onConflict: 'coupon_id,target_type,target_id' })
        .select()
        .single()
    );
  },
  async removeCouponEligibility(id) {
    const client = requireClient();
    unwrap(await client.from('coupon_eligibility').delete().eq('id', id));
  },
  async listPromotions() {
    const client = requireClient();
    return unwrap(await client.from('promotions').select('*, promotion_products(*)').order('priority', { ascending: false }).order('created_at', { ascending: false }));
  },
  async savePromotion(payload) {
    const client = requireClient();
    const op = payload.id
      ? client.from('promotions').update(payload).eq('id', payload.id).select().single()
      : client.from('promotions').insert(payload).select().single();
    const data = unwrap(await op);
    await logAdminAction(payload.id ? 'promotion.update' : 'promotion.create', 'promotions', data.id, `Saved promotion ${data.name}`);
    return data;
  },
  async addPromotionTarget({ promotionId, targetType, targetId }) {
    const client = requireClient();
    return unwrap(
      await client
        .from('promotion_products')
        .upsert({ promotion_id: promotionId, target_type: targetType, target_id: targetId }, { onConflict: 'promotion_id,target_type,target_id' })
        .select()
        .single()
    );
  },
  async removePromotionTarget(id) {
    const client = requireClient();
    unwrap(await client.from('promotion_products').delete().eq('id', id));
  },
};
