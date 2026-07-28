import { redirect } from "next/navigation";
import { getCurrentUser, roleHome } from "@/lib/auth";

export default async function PostLogin() {
  const user = await getCurrentUser();
  if (!user) redirect("/login");
  redirect(roleHome(user.profile.role));
}
