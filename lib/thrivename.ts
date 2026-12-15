// Server only: the Thrive name for a link, e.g. "SRLA Thrive".
import { cleanCompany, thriveName } from "./thrive";
import { clientByThriveToken } from "./thriveserver";
import { admin, SERVER_LIVE } from "./server";
import { DEMO_COMPANY } from "./state";

/** "SRLA Thrive" for this link's company. */
export async function nameForToken(token: string) {
  if (!SERVER_LIVE || token === "demo") return thriveName(DEMO_COMPANY);
  try { const c = await clientByThriveToken(admin(), token); return c ? thriveName(c.name, cleanCompany(c.cfg.thrive)) : "Thrive"; } catch { return "Thrive"; }
}

// "Add to Home Screen" opens this company's Thrive, full screen, like an app.
