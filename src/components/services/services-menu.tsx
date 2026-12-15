"use client";

import { useActionState } from "react";

import { updateServiceItem, type ServicesActionState } from "@/app/services/actions";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import type { ServiceCategory } from "@/types/services";

function splitServiceName(name: string): {
  primary: string;
  secondary: string | null;
} {
  const match = /^(.+?)\s*(\([^)]+\))\s*$/.exec(name.trim());
  if (!match) {
    return { primary: name, secondary: null };
  }
  return { primary: match[1].trim(), secondary: match[2].trim() };
}

function ServiceRow({
  item,
  editable,
}: {
  item: ServiceCategory["items"][number];
  editable: boolean;
}) {
  const [state, formAction, pending] = useActionState<
    ServicesActionState | null,
    FormData
  >(updateServiceItem, null);

  const { primary, secondary } = splitServiceName(item.name);
  const detail = secondary === "(applies to square sets only)" ? "Square sets only" : secondary;

  if (!editable) {
    return (
      <li className="svc-row">
        <div className="svc-line">
          <span>{primary}</span>
          <span className="svc-leader" aria-hidden />
          <span className="svc-price">{item.price}</span>
        </div>
        {detail && <span className="svc-note">{detail}</span>}
        {item.note && <span className="svc-note">{item.note}</span>}
      </li>
    );
  }

  return (
    <li className="svc-edit-row">
      <form action={formAction} className="grid grid-cols-[7rem_minmax(0,1fr)] items-end gap-3">
        <input type="hidden" name="itemId" value={item.id} />
        <div className="col-span-2">
          <p className="font-medium">{primary}</p>
          {detail && <span className="svc-note">{detail}</span>}
        </div>
        <div className="space-y-1">
          <Label htmlFor={`price-${item.id}`} className="text-xs">
            Price
          </Label>
          <Input
            id={`price-${item.id}`}
            name="price"
            defaultValue={item.price}
            required
            className="w-full"
          />
        </div>
        <div className="space-y-1">
          <Label htmlFor={`note-${item.id}`} className="text-xs">
            Note (optional)
          </Label>
          <Input
            id={`note-${item.id}`}
            name="note"
            defaultValue={item.note ?? ""}
            placeholder="e.g. Price varies"
            className="w-full"
          />
        </div>
        <div className="col-span-2 flex items-center gap-3">
          <Button type="submit" size="sm" className="min-h-11" disabled={pending}>
            {pending ? "Saving…" : "Save"}
          </Button>
          {state?.error && (
            <p className="text-destructive text-sm" role="alert">
              {state.error}
            </p>
          )}
          {state?.success && (
            <p className="text-sm text-primary" role="status">
              Saved
            </p>
          )}
        </div>
      </form>
    </li>
  );
}

type ServicesMenuProps = {
  categories: ServiceCategory[];
  isOwner: boolean;
};

export function ServicesMenu({ categories, isOwner }: ServicesMenuProps) {
  if (categories.length === 0) {
    return (
      <div className="text-muted-foreground">
        {isOwner ? (
          <>Apply <code>002_services_and_google.sql</code> to enable the editable services menu.</>
        ) : (
          "Prices are coming soon."
        )}
      </div>
    );
  }

  const hasBaseSets = categories.some(({ title }) => title === "GELX");
  const extras = categories.find(({ title }) => title === "Extras");
  // Specialty full sets are seeded in Extras but priced as complete sets.
  const specialtySets = hasBaseSets
    ? extras?.items.filter(({ name }) => /\bfull set$/i.test(name)) ?? []
    : [];
  const menu = categories.map((category) => {
    if (category.title === "GELX") {
      return { ...category, title: "GelX & full sets", items: [...category.items, ...specialtySets] };
    }
    if (category.id === extras?.id) {
      const items = category.items.filter((item) => !specialtySets.includes(item));
      return { ...category, title: "Finishes & add-ons", items };
    }
    return category;
  });

  return (
    <div className="svc-menu-grid">
      {menu.map((category) => (
        <section key={category.id} className="svc-group">
          <h3 className="svc-group-title">{category.title}</h3>
          <ul role="list" data-reveal-children>
            {category.items.map((item) => (
              <ServiceRow key={item.id} item={item} editable={isOwner} />
            ))}
          </ul>
        </section>
      ))}
    </div>
  );
}
