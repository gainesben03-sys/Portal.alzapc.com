// Each company's Alza Thrive link: /thrive/<company id>-<8-character signature>. Server only.
import { createHmac } from "node:crypto";
import { PORTAL_URL } from "./server";

const secret = () => process.env.ONE_CLICK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "alza";
export const thriveSig = (clientId: string) => createHmac("sha256", secret()).update(`thrive:${clientId}`).digest("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toLowerCase();
export const thriveToken = (clientId: string) => `${clientId}-${thriveSig(clientId)}`;
export const thriveUrl = (clientId: string, base = PORTAL_URL) => `${base}/thrive/${thriveToken(clientId)}`;

// A preview link for showing a company its own branded Thrive before it goes live: sample content only,
// nothing saved or counted. Signed differently, so it can't be turned into the real employee link.
export const previewSig = (clientId: string) => createHmac("sha256", secret()).update(`thrive-preview:${clientId}`).digest("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 10).toLowerCase();
export const previewToken = (clientId: string) => `preview-${clientId}-${previewSig(clientId)}`;
export const previewUrl = (clientId: string, base = PORTAL_URL) => `${base}/thrive/${previewToken(clientId)}`;
