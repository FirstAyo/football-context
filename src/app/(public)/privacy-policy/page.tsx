import { Institution, institutionalMetadata } from "../institution";
export const generateMetadata = () => institutionalMetadata("privacy-policy");
export default function Page() {
  return <Institution name="privacy-policy" />;
}
