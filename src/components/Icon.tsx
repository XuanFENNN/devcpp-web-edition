export function Icon({
  name,
  className = "",
}: {
  name: string;
  className?: string;
}) {
  return (
    <img
      draggable={false}
      className={"icon " + className}
      src={"/assets/icons/" + name + (name.endsWith(".ico") ? "" : ".png")}
      alt=""
    />
  );
}
