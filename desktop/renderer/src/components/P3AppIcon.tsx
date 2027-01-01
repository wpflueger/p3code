// The production icon, as GitHub shows the P3 Code app, whatever this build's channel.
import appIconUrl from "../../../../assets/prod/p3-black-web-apple-touch-180.png";

export function P3AppIcon(props: { readonly className?: string }) {
  return <img src={appIconUrl} alt="" className={props.className} />;
}
