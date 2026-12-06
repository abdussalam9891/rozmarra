import { redirect } from "next/navigation";

// The app opens on the Add screen.
export default function Home() {
  redirect("/add");
}
