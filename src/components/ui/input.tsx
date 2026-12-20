import * as React from "react";

import { useTranslation } from "react-i18next";
import { FormError } from "@/components/ui/form-error";
import { cn } from "@/lib/utils";

const Input = React.forwardRef<HTMLInputElement, React.ComponentProps<"input">>(
  ({ className, type, ...props }, ref) => {
    const { t } = useTranslation();
    const errorId = React.useId();
    const [validation, setValidation] = React.useState("");
    return (
      <>
      <input
        type={type}
        className={cn(
          "flex h-9 w-full rounded-xl border border-input bg-background px-3 py-1 text-base shadow-sm transition-colors file:border-0 file:bg-transparent file:text-sm file:font-medium file:text-foreground placeholder:text-muted-foreground focus-visible:outline-none focus-visible:ring-1 focus-visible:ring-ring aria-invalid:border-destructive aria-invalid:ring-2 aria-invalid:ring-destructive/20 disabled:cursor-not-allowed disabled:opacity-50 md:text-sm",
          className,
        )}
        ref={ref}
        {...props}
        aria-invalid={validation ? true : props["aria-invalid"]}
        aria-describedby={[props["aria-describedby"], validation ? errorId : null].filter(Boolean).join(" ") || undefined}
        onInvalid={(event) => {
          props.onInvalid?.(event);
          event.preventDefault();
          setValidation(type === "email" && event.currentTarget.validity.typeMismatch
            ? t("notify.errEmailInvalid") : t("notify.fieldRequired"));
        }}
        onChange={(event) => { setValidation(""); props.onChange?.(event); }}
      />
      <FormError id={errorId}>{validation}</FormError>
      </>
    );
  },
);
Input.displayName = "Input";

export { Input };
