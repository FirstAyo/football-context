import type { PublicQuery } from "@/lib/football/discovery";
import {
  CollectionDirectory,
  collectionDirectoryMetadata,
} from "../learning-pages";

type Props = { searchParams: Promise<PublicQuery> };
export async function generateMetadata({ searchParams }: Props) {
  return collectionDirectoryMetadata("series", await searchParams);
}
export default async function Page({ searchParams }: Props) {
  return <CollectionDirectory kind="series" raw={await searchParams} />;
}
