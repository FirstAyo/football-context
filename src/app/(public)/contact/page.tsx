import { Institution, institutionalMetadata } from "../institution";
export const generateMetadata = () => institutionalMetadata("contact");
export default function Page() {
  return <Institution name="contact" />;
}
