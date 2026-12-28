import { Institution, institutionalMetadata } from "../institution";
export const generateMetadata = () => institutionalMetadata("about");
export default function Page() {
  return <Institution name="about" />;
}
