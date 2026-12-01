import LegalPage, { legalMetadata } from "@/components/LegalPage";
import { TERMS } from "@/lib/legal";

export const revalidate = 300;
export const metadata = legalMetadata(TERMS);

export default function TermsPage() {
  return <LegalPage doc={TERMS} />;
}
