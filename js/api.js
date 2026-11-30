// Supabase 데이터 및 기능 호출
import { supabase, SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY } from './supabase.js';

export const listProducts = () => supabase
  .from('products')
  .select('id, name, description, price, subject, is_active, created_at')
  .eq('is_active', true)
  .order('created_at', { ascending: true });

export const myEntitlements = () => supabase
  .from('download_entitlements')
  .select('id, order_id, product_id, is_used, used_at, created_at');

export const myOrders = () => supabase
  .from('orders')
  .select('id, product_id, payer_name, amount, status, created_at')
  .order('created_at', { ascending: false });

export const createOrder = (productId, payerName) => supabase.functions.invoke('create-order', {
  body: { product_id: productId, payer_name: payerName }
});

export const adminManageOrders = (body) => supabase.functions.invoke('admin-manage-orders', { body });

export async function requestDownload(productId) {
  const { data: { session }, error } = await supabase.auth.getSession();
  if (error) throw error;
  if (!session?.access_token) throw new Error('로그인이 필요합니다.');

  const response = await fetch(`${SUPABASE_URL}/functions/v1/download-pdf`, {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${session.access_token}`,
      'apikey': SUPABASE_PUBLISHABLE_KEY,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify({ product_id: productId })
  });

  if (!response.ok) {
    let message = '다운로드를 완료하지 못했습니다.';
    try {
      const result = await response.json();
      if (result?.error === 'No available download permission') message = '사용 가능한 다운로드 권한이 없습니다.';
      else if (result?.error === 'Login required' || result?.error === 'Invalid login') message = '로그인 후 다시 시도해 주세요.';
      else if (result?.error === 'File unavailable') message = '파일을 찾을 수 없습니다. 관리자에게 문의해 주세요.';
    } catch {}
    throw new Error(message);
  }

  const blob = await response.blob();
  if (blob.type && blob.type !== 'application/pdf') throw new Error('PDF 파일 응답이 아닙니다.');
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = '자료.pdf';
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}
