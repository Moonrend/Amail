"use client";

import { useState } from "react";
import {
  DropdownMenu,
  DropdownTrigger,
  DropdownContent,
} from "@/components/ui/dropdown";
import { MenuItem } from "@/components/ui/menu-item";
import { Button } from "@/components/ui/button";
import { useIcons, type IconName } from "@/lib/icon-context";

// Seed rows for the generated menu — replace with your own.
const ITEMS: { icon: IconName; label: string }[] = [
  { icon: "mail", label: "Email" },
  { icon: "bell", label: "Notifications" },
  { icon: "shield", label: "Privacy" },
  { icon: "settings", label: "General" },
  { icon: "palette", label: "Theme" },
  { icon: "monitor", label: "Display" },
];

export function DropdownDemo() {
  const icons = useIcons();
  const [selected, setSelected] = useState<string | null>("Email");
  const rows = ITEMS;
  const checkedIndex = rows.findIndex((item) => item.label === selected);

  const renderRow = (item: (typeof ITEMS)[number], index: number) => (
    <MenuItem
      key={item.label}
      index={index}
      icon={icons[item.icon]}
      label={item.label}
      checked={selected === item.label}
      onSelect={() => setSelected(item.label)}
    />
  );

  const content = (
    <>
      {rows.map(renderRow)}
    </>
  );

  return (
    <DropdownMenu>
      <DropdownTrigger
        render={
          <Button variant="ghost" trailingIcon={icons["chevron-down"]}>
            {selected ?? "Choose"}
          </Button>
        }
      />
      <DropdownContent checkedIndex={checkedIndex === -1 ? undefined : checkedIndex}>
        {content}
      </DropdownContent>
    </DropdownMenu>
  );
}
