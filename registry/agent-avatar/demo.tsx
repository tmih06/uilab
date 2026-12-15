"use client";

import { useMemo, useState } from "react";
import {
  ALL_AVATARS,
  Avatar,
  AvatarGroup,
  resolveAvatar,
} from "@/components/ui/agent-avatar";
import type {
  AvatarMotion,
  AvatarSeason,
  AvatarShape,
  AvatarStatus,
  AvatarVariant,
  ProfileReaction,
} from "@/components/ui/agent-avatar";
import type { DemoLocale } from "@/components/docs/demo";
import { Switch } from "@/components/ui/choice-controls";
import { Slider } from "@/components/ui/range-slider";
import { Combobox, Select } from "@/components/ui/select-field";
import { Panel, Shell, ShellHeader } from "@/components/ui/surface";
import { TextField } from "@/components/ui/text-field";

const variants: Array<AvatarVariant> = [
  "all",
  "doodles",
  "blocks",
  "profiles",
  "bloom",
  "stamps",
  "pixels",
];
const shapes: Array<AvatarShape> = ["auto", "circle", "squircle", "square"];
const seasons = ["original", "auto", "spring", "summer", "autumn", "winter"] as const;
const motions: Array<AvatarMotion> = ["auto", "hover", "always", "off"];
const reactions = ["auto", "none", "delight", "curious", "sleepy"] as const;
const statuses = ["none", "online", "away", "busy", "working"] as const;
const paletteNames = [
  "default",
  "sunny",
  "vivid",
  "pastel",
  "editorial",
  "ocean",
  "candy",
  "earth",
  "mono",
  "boring",
  "custom",
] as const;

type PlaygroundCopy = {
  title: string;
  subtitle: (count: number, name: string, color: string) => string;
  seed: string;
  pack: string;
  avatar: string;
  searchAvatars: string;
  deterministic: string;
  deterministicDescription: string;
  shape: string;
  season: string;
  motion: string;
  palette: string;
  customColors: string;
  customColorsDescription: string;
  size: string;
  background: string;
  backgroundColor: string;
  reaction: string;
  status: string;
  avatarTitle: string;
  customTitle: string;
  photoUrl: string;
  photoUrlDescription: string;
  photoAlt: string;
  interactive: string;
  interactiveDescription: string;
};

const copy: Record<DemoLocale, PlaygroundCopy> = {
  en: {
    title: "Winkfold playground",
    subtitle: (count, name, color) =>
      `${count} deterministic SVG avatars · ${name} · ${color}`,
    seed: "Seed",
    pack: "Pack",
    avatar: "Avatar",
    searchAvatars: "Search all avatars",
    deterministic: "Deterministic from seed",
    deterministicDescription: "Winkfold picks the character",
    shape: "Shape",
    season: "Season",
    motion: "Motion",
    palette: "Palette",
    customColors: "Custom colors",
    customColorsDescription: "Comma-separated CSS colors",
    size: "Size",
    background: "Background",
    backgroundColor: "Background color",
    reaction: "Reaction",
    status: "Status badge",
    avatarTitle: "Title",
    customTitle: "Custom title",
    photoUrl: "Photo URL",
    photoUrlDescription: "Falls back to the SVG if empty or broken",
    photoAlt: "Photo alt",
    interactive: "Interactive",
    interactiveDescription: "Eye tracking, tilt, click and keyboard reactions",
  },
  ar: {
    title: "ملعب وينكفولد",
    subtitle: (count, name, color) => `${count} صورة رمزية حتمية · ${name} · ${color}`,
    seed: "الاسم",
    pack: "المجموعة",
    avatar: "الصورة الرمزية",
    searchAvatars: "ابحث في كل الصور الرمزية",
    deterministic: "اختيار حتمي من الاسم",
    deterministicDescription: "يختار وينكفولد الشخصية",
    shape: "الشكل",
    season: "الموسم",
    motion: "الحركة",
    palette: "لوحة الألوان",
    customColors: "ألوان مخصصة",
    customColorsDescription: "ألوان CSS مفصولة بفواصل",
    size: "الحجم",
    background: "الخلفية",
    backgroundColor: "لون الخلفية",
    reaction: "التفاعل",
    status: "شارة الحالة",
    avatarTitle: "العنوان",
    customTitle: "عنوان مخصص",
    photoUrl: "رابط الصورة",
    photoUrlDescription: "يعود إلى SVG إذا كان الحقل فارغًا أو تعطلت الصورة",
    photoAlt: "النص البديل للصورة",
    interactive: "تفاعلي",
    interactiveDescription: "تتبع العين وإمالة الوجه والنقر وتفاعلات لوحة المفاتيح",
  },
};

const options = (values: ReadonlyArray<string>) =>
  values.map((value) => ({ value, label: value[0].toUpperCase() + value.slice(1) }));

function isOneOf<T extends string>(values: ReadonlyArray<T>, value: string): value is T {
  return values.some((option) => option === value);
}

function colorList(value: string) {
  const colors = value
    .split(",")
    .map((color) => color.trim())
    .filter(Boolean);
  return colors.length ? colors : undefined;
}

function Playground({ locale }: { locale: DemoLocale }) {
  const text = copy[locale];
  const [seed, setSeed] = useState("Maria Mitchell");
  const [variant, setVariant] = useState<AvatarVariant>("all");
  const [avatarId, setAvatarId] = useState("auto");
  const [shape, setShape] = useState<AvatarShape>("auto");
  const [seasonChoice, setSeasonChoice] = useState<(typeof seasons)[number]>("original");
  const [motion, setMotion] = useState<AvatarMotion>("auto");
  const [palette, setPalette] = useState<(typeof paletteNames)[number]>("default");
  const [customColors, setCustomColors] = useState("#108DFB, #743FE5, #00D85A");
  const [size, setSize] = useState(96);
  const [backgroundMode, setBackgroundMode] = useState("default");
  const [backgroundColor, setBackgroundColor] = useState("#F4EFE6");
  const [interactive, setInteractive] = useState(true);
  const [reactionChoice, setReactionChoice] =
    useState<(typeof reactions)[number]>("auto");
  const [statusChoice, setStatusChoice] = useState<(typeof statuses)[number]>("none");
  const [src, setSrc] = useState("");
  const [alt, setAlt] = useState("");
  const [titleMode, setTitleMode] = useState("name");
  const [customTitle, setCustomTitle] = useState("");

  const avatarOptions = useMemo(
    () => [
      {
        value: "auto",
        label: text.deterministic,
        description: text.deterministicDescription,
      },
      ...ALL_AVATARS.filter((item) => variant === "all" || item.pack === variant).map(
        (item) => ({
          value: item.id,
          label: item.name,
          description: item.pack,
        }),
      ),
    ],
    [text, variant],
  );

  const season: AvatarSeason | undefined =
    seasonChoice === "original" ? undefined : seasonChoice;
  const colors =
    palette === "default"
      ? undefined
      : palette === "custom"
        ? colorList(customColors)
        : palette;
  const background =
    backgroundMode === "default"
      ? undefined
      : backgroundMode === "transparent"
        ? "transparent"
        : backgroundColor;
  const reaction: ProfileReaction | null | undefined =
    reactionChoice === "auto"
      ? undefined
      : reactionChoice === "none"
        ? null
        : reactionChoice;
  const status: AvatarStatus | undefined =
    statusChoice === "none" ? undefined : statusChoice;
  const title =
    titleMode === "off" ? false : titleMode === "custom" ? customTitle || seed : true;
  const avatar = avatarId === "auto" ? undefined : avatarId;

  const resolved = resolveAvatar({
    name: seed,
    variant,
    avatar,
    colors,
    season,
    shape,
    background,
  });

  const avatarProps = {
    name: seed,
    variant,
    avatar,
    colors,
    season,
    shape,
    motion,
    interactive,
    reaction,
    background,
    title,
    src: src.trim() || undefined,
    alt: alt.trim() || undefined,
  };

  return (
    <Shell className="w-full max-w-2xl">
      <ShellHeader
        title={text.title}
        subtitle={text.subtitle(ALL_AVATARS.length, resolved.name, resolved.color)}
      />
      <div className="grid gap-1.5">
        <Panel className="flex min-h-72 flex-col items-center justify-center gap-5 overflow-hidden p-6">
          <Avatar {...avatarProps} size={size} status={status} />
          <div className="[--avatar-gap:var(--surface-inset)]">
            <AvatarGroup
              size="md"
              max={5}
              variant={variant}
              colors={colors}
              season={season}
              shape={shape}
              motion={motion}
              interactive={interactive}
              background={background}
              people={[
                { name: seed, avatar },
                { name: "Ada Lovelace" },
                { name: "Grace Hopper" },
                { name: "Alan Turing" },
                { name: "Margaret Hamilton" },
                { name: "Katherine Johnson" },
                { name: "Radia Perlman" },
              ]}
            />
          </div>
        </Panel>
        <Panel className="min-w-0 p-3">
          <div className="grid grid-cols-1 gap-2 @sm:grid-cols-2 @xl:grid-cols-3">
            <TextField
              label={text.seed}
              value={seed}
              onChange={(e) => setSeed(e.target.value)}
            />
            <Select
              label={text.pack}
              options={options(variants)}
              value={variant}
              onValueChange={(next) => {
                if (!isOneOf(variants, next)) {
                  return;
                }
                setVariant(next);
                if (
                  avatarId !== "auto" &&
                  next !== "all" &&
                  !avatarId.startsWith(`${next}/`)
                ) {
                  setAvatarId("auto");
                }
              }}
            />
            <Combobox
              label={text.avatar}
              options={avatarOptions}
              value={avatarId}
              onValueChange={(next) => setAvatarId(next ?? "auto")}
              placeholder={text.searchAvatars}
            />
            <Select
              label={text.shape}
              options={options(shapes)}
              value={shape}
              onValueChange={(next) => {
                if (isOneOf(shapes, next)) {
                  setShape(next);
                }
              }}
            />
            <Select
              label={text.season}
              options={options(seasons)}
              value={seasonChoice}
              onValueChange={(next) => {
                if (isOneOf(seasons, next)) {
                  setSeasonChoice(next);
                }
              }}
            />
            <Select
              label={text.motion}
              options={options(motions)}
              value={motion}
              onValueChange={(next) => {
                if (isOneOf(motions, next)) {
                  setMotion(next);
                }
              }}
            />
            <Select
              label={text.palette}
              options={options(paletteNames)}
              value={palette}
              onValueChange={(next) => {
                if (isOneOf(paletteNames, next)) {
                  setPalette(next);
                }
              }}
            />
            {palette === "custom" && (
              <TextField
                label={text.customColors}
                description={text.customColorsDescription}
                value={customColors}
                onChange={(e) => setCustomColors(e.target.value)}
              />
            )}
            <div className="@sm:col-span-2">
              <Slider
                label={text.size}
                min={16}
                max={160}
                step={1}
                defaultValue={96}
                onValueChange={(next) => setSize(next)}
                format={(value) => `${value}px`}
              />
            </div>
            <Select
              label={text.background}
              options={options(["default", "transparent", "custom"])}
              value={backgroundMode}
              onValueChange={setBackgroundMode}
            />
            {backgroundMode === "custom" && (
              <TextField
                label={text.backgroundColor}
                type="color"
                value={backgroundColor}
                onChange={(e) => setBackgroundColor(e.target.value)}
              />
            )}
            <Select
              label={text.reaction}
              options={options(reactions)}
              value={reactionChoice}
              onValueChange={(next) => {
                if (isOneOf(reactions, next)) {
                  setReactionChoice(next);
                }
              }}
            />
            <Select
              label={text.status}
              options={options(statuses)}
              value={statusChoice}
              onValueChange={(next) => {
                if (isOneOf(statuses, next)) {
                  setStatusChoice(next);
                }
              }}
            />
            <Select
              label={text.avatarTitle}
              options={options(["name", "custom", "off"])}
              value={titleMode}
              onValueChange={setTitleMode}
            />
            {titleMode === "custom" && (
              <TextField
                label={text.customTitle}
                value={customTitle}
                onChange={(e) => setCustomTitle(e.target.value)}
              />
            )}
            <TextField
              label={text.photoUrl}
              type="url"
              description={text.photoUrlDescription}
              value={src}
              onChange={(e) => setSrc(e.target.value)}
              placeholder="https://…"
            />
            <TextField
              label={text.photoAlt}
              value={alt}
              onChange={(e) => setAlt(e.target.value)}
            />
            <div className="@sm:col-span-2">
              <Switch
                label={text.interactive}
                description={text.interactiveDescription}
                checked={interactive}
                onCheckedChange={setInteractive}
              />
            </div>
          </div>
        </Panel>
      </div>
    </Shell>
  );
}

export default function AgentAvatarDemo({
  variant,
  locale = "en",
}: {
  variant?: string;
  locale?: DemoLocale;
}) {
  if (variant === "Group") {
    return (
      <div className="flex flex-col items-center gap-6 [--avatar-gap:var(--surface-inset)]">
        <AvatarGroup
          size="md"
          max={4}
          variant="all"
          interactive
          people={[
            { name: "i18n-agent", kind: "agent", status: "working" },
            { name: "Ana Ribeiro", status: "online" },
            { name: "Jonas Weber", status: "away" },
            { name: "release-bot", kind: "agent" },
            { name: "Mei Tanaka" },
            { name: "Omar Haddad" },
          ]}
        />
        <AvatarGroup
          size="sm"
          variant="pixels"
          shape="squircle"
          people={[
            { name: "Lena Fischer" },
            { name: "Sam Okafor" },
            { name: "docs-agent", kind: "agent" },
          ]}
        />
      </div>
    );
  }
  return <Playground locale={locale} />;
}
