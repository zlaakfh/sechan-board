/* sechan study — Supabase 연결 설정
 * 브라우저에 그대로 노출되는 공개(anon/publishable) 키입니다.
 * service_role 같은 관리자 키는 절대 넣지 않습니다.
 * 세찬 보드와 같은 프로젝트를 쓰되, 행은 id='study' 하나만 사용합니다.
 */
window.SUPABASE_CONFIG = {
  url: "https://nrcapjdpjhpvhxrvqbez.supabase.co",
  anonKey: "sb_publishable_72lffFixAD8hWwwvrnWzsQ_a-iXtNFu",
  table: "board_state",
  rowId: "study"
};
