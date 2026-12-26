/**
 * utils/expressPlatform.js (Open-Source Stub)
 * ------------------------------------------------------------
 * 为遵守第三方电商/物流平台接口合规要求，开源仓库仅提供接口桩实现，
 * 保证客户端完整编译运行；本地短信自动提取取件码、亮屏大字展示及
 * 平台直达跳转均已在 utils/expressPickup.js 中完整开源。
 */

const STUB_MSG = '开源版本未包含第三方电商私有抓取协议，请使用短信自动提码或直接跳转官方 App';
const stubReject = () => Promise.reject(new Error(STUB_MSG));

export function getTaobaoCred() { return null; }
export function clearTaobaoCred() {}
export function openTaobaoWebLogin() { return stubReject(); }
export function fetchTaobaoIdentityCode() { return stubReject(); }
export function fetchTaobaoPendingParcels() { return Promise.resolve([]); }

export function getPddCred() { return null; }
export function clearPddCred() {}
export function openPddWebLogin() { return stubReject(); }
export function openPddInAppIdCode() { return stubReject(); }
export function fetchPddIdentityCode() { return stubReject(); }
export function fetchPddPendingParcels() { return Promise.resolve([]); }
export function pddGenLoginQr() { return stubReject(); }
export function pddCheckLoginQr() { return stubReject(); }
export function pddAuthTicket() { return stubReject(); }
export function pddStartVerifyChallenge() { return stubReject(); }
export function pddSubmitVerifySms() { return stubReject(); }
export function pddFetchQuizQuestion() { return stubReject(); }
export function pddSubmitQuizAnswer() { return stubReject(); }

export function getJdCred() { return null; }
export function clearJdCred() {}
export function openJdWebLogin() { return stubReject(); }
export function saveJdManualCookie() { return false; }
export function fetchJdIdentityCode() { return stubReject(); }

export function getSfCred() { return null; }
export function getSfStaticSeg() { return ''; }
export function saveSfStaticSeg() { return false; }
export function clearSfAll() {}
export function openSfWebLogin() { return stubReject(); }
export function generateSfIdentityCode() { return stubReject(); }
export function fetchSfPendingParcels() { return Promise.resolve([]); }
