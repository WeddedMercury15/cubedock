import { BoxIcon } from "lucide-react"

import { cn } from "@/lib/utils"

const MODRINTH_PATH =
  "M12.252.004a11.78 11.768 0 0 0-8.92 3.73 11 10.999 0 0 0-2.17 3.11 11.37 11.359 0 0 0-1.16 5.169c0 1.42.17 2.5.6 3.77.24.759.77 1.899 1.17 2.529a12.3 12.298 0 0 0 8.85 5.639c.44.05 2.54.07 2.76.02.2-.04.22.1-.26-1.7l-.36-1.37-1.01-.06a8.5 8.489 0 0 1-5.18-1.8 5.34 5.34 0 0 1-1.3-1.26c0-.05.34-.28.74-.5a37.572 37.545 0 0 1 2.88-1.629c.03 0 .5.45 1.06.98l1 .97 2.07-.43 2.06-.43 1.47-1.47c.8-.8 1.48-1.5 1.48-1.52 0-.09-.42-1.63-.46-1.7-.04-.06-.2-.03-1.02.18-.53.13-1.2.3-1.45.4l-.48.15-.53.53-.53.53-.93.1-.93.07-.52-.5a2.7 2.7 0 0 1-.96-1.7l-.13-.6.43-.57c.68-.9.68-.9 1.46-1.1.4-.1.65-.2.83-.33.13-.099.65-.579 1.14-1.069l.9-.9-.7-.7-.7-.7-1.95.54c-1.07.3-1.96.53-1.97.53-.03 0-2.23 2.48-2.63 2.97l-.29.35.28 1.03c.16.56.3 1.16.31 1.34l.03.3-.34.23c-.37.23-2.22 1.3-2.84 1.63-.36.2-.37.2-.44.1-.08-.1-.23-.6-.32-1.03-.18-.86-.17-2.75.02-3.73a8.84 8.839 0 0 1 7.9-6.93c.43-.03.77-.08.78-.1.06-.17.5-2.999.47-3.039-.01-.02-.1-.02-.2-.03Zm3.68.67c-.2 0-.3.1-.37.38-.06.23-.46 2.42-.46 2.52 0 .04.1.11.22.16a8.51 8.499 0 0 1 2.99 2 8.38 8.379 0 0 1 2.16 3.449 6.9 6.9 0 0 1 .4 2.8c0 1.07 0 1.27-.1 1.73a9.37 9.369 0 0 1-1.76 3.769c-.32.4-.98 1.06-1.37 1.38-.38.32-1.54 1.1-1.7 1.14-.1.03-.1.06-.07.26.03.18.64 2.56.7 2.78l.06.06a12.07 12.058 0 0 0 7.27-9.4c.13-.77.13-2.58 0-3.4a11.96 11.948 0 0 0-5.73-8.578c-.7-.42-2.05-1.06-2.25-1.06Z"

const CURSEFORGE_PATH =
  "M18.326 9.2145S23.2261 8.4418 24 6.1882h-7.5066V4.4H0l2.0318 2.3576V9.173s5.1267-.2665 7.1098 1.2372c2.7146 2.516-3.053 5.917-3.053 5.917L5.0995 19.6c1.5465-1.4726 4.494-3.3775 9.8983-3.2857-2.0565.65-4.1245 1.6651-5.7344 3.2857h10.9248l-1.0288-3.2726s-7.918-4.6688-.8336-7.1127z"

const SPIGOT_PATH =
  "M12.644 2.44c-.179.033-.456.182-.603.331-.245.2-.588.232-2.023.133l-1.713-.116.049.713.049.713h.652c.36-.016 1.207-.05 1.876-.083l1.224-.083v3.317l-.44.05c-.425.05-.457.1-.457.862 0 .713-.05.813-.36.863-.26.033-.39.182-.44.464-.016.232-.114.448-.18.497-.08.05-.228.597-.326 1.211-.228 1.526-.375 1.708-1.37 1.84-1.436.167-2.056.134-2.056-.148 0-.2-.244-.25-1.158-.25-1.012 0-1.158-.032-1.24-.33-.065-.25-.228-.333-.62-.333s-.555.083-.62.332c-.082.299-.228.332-1.224.332-1.011 0-1.158.033-1.256.332-.049.182-.18.331-.26.331-.082 0-.148.863-.148 1.99 0 1.609.05 1.99.229 1.99.13 0 .293.15.342.332.082.282.245.332 1.175.332.914 0 1.077.05 1.142.331.13.465 1.11.465 1.24 0 .065-.282.228-.331 1.158-.331.849 0 1.077-.05 1.077-.25 0-.397 2.121-.33 3.426.117 1.583.53 5.14.53 6.82 0 .653-.199 1.256-.332 1.338-.282.359.232.163.896-.343 1.178-.587.298-.587.563 0 1.956l.343.797 1.599-.067c1.73-.083 2.822-.48 3.915-1.41l.539-.464-.31-.912c-.327-.962-.734-1.327-1.518-1.327-.342 0-.473-.149-.766-.796-.506-1.144-1.224-1.758-2.758-2.355-.799-.315-1.582-.746-1.99-1.127-.604-.548-.685-.73-.832-1.775-.098-.63-.245-1.194-.326-1.244-.066-.05-.164-.265-.18-.497-.049-.282-.18-.431-.424-.464-.326-.05-.375-.15-.375-.863 0-.763-.033-.812-.44-.862-.458-.05-.458-.05-.507-1.526-.032-.929.017-1.542.13-1.658.115-.116.93-.183 2.09-.183h1.908l.05-.564c.032-.298-.017-.63-.099-.713-.098-.1-.816-.083-1.909.05-1.256.15-1.778.15-1.86.017-.146-.25-.848-.481-1.24-.398z"

const THUNDERSTORE_PATH =
  "m.322 13.174 4.706 8.192L7.2 16.855 4.824 12.72a1.416 1.416 0 0 1 0-1.444l2.965-5.16c.265-.46.718-.723 1.245-.723h1.595l-3.086 6.953h3.812L6.171 22.403 16.583 9.914h-3.201l2.184-4.52h6.052L24 1.25H7.175c-.86 0-1.598.428-2.028 1.174l-4.825 8.4a2.306 2.306 0 0 0 0 2.35m7.213 9.576h9.29a2.29 2.29 0 0 0 2.03-1.176l4.825-8.4a2.317 2.317 0 0 0 0-2.35l-1.93-3.36h-4.763l2.19 3.813c.262.46.262.987 0 1.444l-2.964 5.162a1.41 1.41 0 0 1-1.248.723h-2.154l-1.497-.017z"

const HANGAR_ICON =
  "data:image/png;base64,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"

export function PluginSourceIcon({
  source,
  className,
}: {
  source: string
  className?: string
}) {
  const key = source.toLowerCase()

  if (key === "modrinth") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="#1bd96a"
        aria-hidden="true"
        className={cn("size-3.5 shrink-0", className)}
      >
        <path d={MODRINTH_PATH} />
      </svg>
    )
  }

  if (key === "curseforge" || key === "curse") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="#f16436"
        aria-hidden="true"
        className={cn("size-3.5 shrink-0", className)}
      >
        <path d={CURSEFORGE_PATH} />
      </svg>
    )
  }

  if (key === "spigot" || key === "spiget" || key === "spig") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="#ed8106"
        aria-hidden="true"
        className={cn("size-3.5 shrink-0", className)}
      >
        <path d={SPIGOT_PATH} />
      </svg>
    )
  }

  if (key === "thunderstore") {
    return (
      <svg
        viewBox="0 0 24 24"
        fill="#23ffb0"
        aria-hidden="true"
        className={cn("size-3.5 shrink-0", className)}
      >
        <path d={THUNDERSTORE_PATH} />
      </svg>
    )
  }

  if (key === "hangar") {
    return (
      <img
        src={HANGAR_ICON}
        alt=""
        className={cn("size-3.5 shrink-0", className)}
      />
    )
  }

  return (
    <BoxIcon
      aria-hidden="true"
      className={cn("size-3.5 shrink-0 text-muted-foreground", className)}
    />
  )
}
