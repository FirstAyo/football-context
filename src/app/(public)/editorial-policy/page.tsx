import { Institution, institutionalMetadata } from "../institution";
export const generateMetadata = () => institutionalMetadata("editorial-policy");
export default function Page() {
  return <Institution name="editorial-policy" />;
}
