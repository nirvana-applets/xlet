import { useRouter, type CurrentScreen } from "@nirvanacp/sdk/react";
import { ORIGIN, lastOwnAvatar, profileUrl } from "../model";
import { useAccount } from "../store";
import { Avatar } from "../ui/frame";
import { Icon, type IconName } from "../ui/icons";
import { Sheet } from "../ui/sheet";

/**
 * The side menu, opened from the avatar in Home's top bar, as X's app does: the account, then
 * Profile, Bookmarks and Settings. Each row closes the menu by leaving it for its destination.
 */
export function MenuScreen(_: { screen: CurrentScreen }) {
  const { navigate } = useRouter();
  const { account } = useAccount();
  const handle = account?.handle ?? null;

  // Profile opens over Home in its history, so Back returns to Home. Before the account is known
  // the Profile context finds it.
  const profile = () => handle ? navigate({ url: profileUrl(handle), context: "primary" }) : navigate({ url: `${ORIGIN}/settings/account`, context: "primary" });
  const rows: { label: string; icon: IconName; open(): void }[] = [
    { label: "Profile", icon: "person", open: profile },
    { label: "Bookmarks", icon: "bookmark", open: () => navigate({ screen: "library", mode: "root" }) },
    { label: "Settings", icon: "settings", open: () => navigate({ screen: "settings", mode: "replace" }) },
  ];

  const title = <span className="menu-account">
    <Avatar src={lastOwnAvatar()} size={40} name={handle ?? ""} />
    {account?.name && <span className="name">{account.name}</span>}
    <span className="handle">{handle ? `@${handle}` : "Your account"}</span>
  </span>;

  return <Sheet side="left" title={title}>
    <nav className="menu-rows" aria-label="Menu">
      {rows.map(row => <button type="button" key={row.label} className="sheet-action" onClick={row.open}>
        <Icon name={row.icon} />{row.label}
      </button>)}
    </nav>
  </Sheet>;
}
