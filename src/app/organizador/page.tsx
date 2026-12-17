import { cookies } from "next/headers";
import { OrganizerStudio } from "@/components/organizer/OrganizerStudio";
import { verifyOrganizerSession } from "@/lib/server/admin-store";
import { COOKIE_NAMES } from "@/lib/server/keys";

export const dynamic = "force-dynamic";

export default async function OrganizerPage() {
  const cookieStore = await cookies();
  const token = cookieStore.get(COOKIE_NAMES.organizerSession)?.value;
  let authenticated = false;
  try {
    authenticated = await verifyOrganizerSession(token);
  } catch {
    authenticated = false;
  }

  return <OrganizerStudio initialAuthenticated={authenticated} />;
}
