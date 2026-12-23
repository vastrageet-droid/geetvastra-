import { AddressBook } from "@/components/store/forms";
import { addressBook } from "@/lib/loaders";

export default async function Page() {
  return <AddressBook addresses={await addressBook()} />;
}
