// Each company's Alza Thrive link: /thrive/<company id>-<8-character signature>. Server only.
import { createHmac } from "node:crypto";
import { PORTAL_URL } from "./server";

const secret = () => process.env.ONE_CLICK_SECRET || process.env.SUPABASE_SERVICE_ROLE_KEY || "alza";
export const thriveSig = (clientId: string) => createHmac("sha256", secret()).update(`thrive:${clientId}`).digest("base64url").replace(/[^A-Za-z0-9]/g, "").slice(0, 8).toLowerCase();
export const thriveToken = (clientId: string) => `${clientId}-${thriveSig(clientId)}`;
export const thriveUrl = (clientId: string, base = PORTAL_URL) => `${base}/thrive/${thriveToken(clientId)}`;
