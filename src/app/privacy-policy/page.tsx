import LegalPage, { legalMetadata } from "@/components/LegalPage";
import { PRIVACY } from "@/lib/legal";

export const revalidate = 300;
export const metadata = legalMetadata(PRIVACY);

export default function PrivacyPolicyPage() {
  return <LegalPage doc={PRIVACY} />;
}
