"use client";
import {
  Children,
  isValidElement,
  ReactNode,
  useEffect,
  useId,
  useState,
} from "react";
import { Input } from "./primitives/input";

type Option = { value: string; label: string; disabled?: boolean };
function text(node: ReactNode): string {
  return Children.toArray(node)
    .map((child) =>
      isValidElement<{ children?: ReactNode }>(child)
        ? text(child.props.children)
        : String(child),
    )
    .join("");
}
function optionsFrom(children: ReactNode): Option[] {
  return Children.toArray(children).flatMap((child) => {
    if (
      !isValidElement<{
        value?: string | number;
        children?: ReactNode;
        disabled?: boolean;
      }>(child)
    )
      return [];
    if (child.type !== "option") return optionsFrom(child.props.children);
    const label = text(child.props.children);
    return [
      {
        value: String(child.props.value ?? label),
        label,
        disabled: child.props.disabled,
      },
    ];
  });
}
/** Native, keyboard-accessible search suggestions; only listed values are saved. */
export function SearchSelect({
  children,
  value,
  defaultValue,
  onChange,
  disabled,
  required,
  className,
  id,
  "aria-label": label,
}: {
  children: ReactNode;
  value?: string | number;
  defaultValue?: string | number;
  onChange?: (selection: { target: { value: string } }) => void;
  disabled?: boolean;
  required?: boolean;
  className?: string;
  id?: string;
  "aria-label"?: string;
}) {
  const list = useId();
  const options = optionsFrom(children);
  const [fallback, setFallback] = useState(
    String(defaultValue ?? options[0]?.value ?? ""),
  );
  const selected = options.find((o) => o.value === String(value ?? fallback));
  const [query, setQuery] = useState(selected?.label || "");
  useEffect(() => setQuery(selected?.label || ""), [selected?.label]);
  return (
    <span className="search-select">
      <Input
        id={id}
        aria-label={label}
        className={className}
        list={list}
        value={query}
        disabled={disabled}
        required={required}
        autoComplete="off"
        placeholder="Type to search…"
        onFocus={(ev) => ev.target.select()}
        onChange={(ev) => {
          const next = ev.target.value;
          setQuery(next);
          const match = options.find(
            (o) => !o.disabled && o.label.toLowerCase() === next.toLowerCase(),
          );
          if (match) {
            setFallback(match.value);
            onChange?.({ target: { value: match.value } });
          }
        }}
        onBlur={() => setQuery(selected?.label || "")}
      />
      <datalist id={list}>
        {options
          .filter((o) => !o.disabled)
          .map((o) => (
            <option key={o.value} value={o.label} />
          ))}
      </datalist>
    </span>
  );
}
