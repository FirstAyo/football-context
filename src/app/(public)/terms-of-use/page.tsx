import { Institution, institutionalMetadata } from "../institution";
export const generateMetadata = () => institutionalMetadata("terms-of-use");
export default function Page() {
  return <Institution name="terms-of-use" />;
}
