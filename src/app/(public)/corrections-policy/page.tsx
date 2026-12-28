import { Institution, institutionalMetadata } from "../institution";
export const generateMetadata = () =>
  institutionalMetadata("corrections-policy");
export default function Page() {
  return <Institution name="corrections-policy" />;
}
