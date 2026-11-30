// Supabase 연결 객체 (모든 JS 파일은 여기서 가져다 씀)
// 사용법: import { supabase } from './supabase.js';
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

export const SUPABASE_URL = 'https://eyvbjpswjenqagsqbxkm.supabase.co';

// ▼▼▼ 여기에 sb_publishable_ 로 시작하는 키를 붙여넣으세요 (공개돼도 되는 키) ▼▼▼
// ※ service_role / secret 키는 절대 넣지 마세요.
export const SUPABASE_PUBLISHABLE_KEY = 'sb_publishable_LhzI4zhAXKjYOUKlMjSlrQ_RhFIY3A7';
// ▲▲▲

export const isConfigured =
  SUPABASE_PUBLISHABLE_KEY.startsWith('sb_publishable_') &&
  !SUPABASE_PUBLISHABLE_KEY.includes('여기에');

export const supabase = isConfigured
  ? createClient(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
      auth: {
        flowType: 'pkce',          // 정적 사이트(GitHub Pages)에 권장되는 방식
        persistSession: true,      // 로그인 상태 유지
        autoRefreshToken: true,
        detectSessionInUrl: true,  // 구글 로그인 후 돌아왔을 때 세션 자동 처리
      },
    })
  : null;
