import * as React from 'react';
import { Slot } from '@radix-ui/react-slot';
import { cva, type VariantProps } from 'class-variance-authority';
import { cn } from '@/lib/utils';

const buttonVariants = cva(
  'inline-flex items-center justify-center gap-2 whitespace-nowrap rounded-md text-sm font-medium transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-forest-900/30 focus-visible:ring-offset-1 focus-visible:ring-offset-background disabled:pointer-events-none disabled:opacity-50',
  {
    variants: {
      variant: {
        default: 'bg-forest-900 text-ivory-100 hover:bg-forest-800 shadow-editorial',
        highlight: 'bg-terracotta-600 text-ivory-50 hover:bg-terracotta-700 shadow-editorial',
        destructive: 'bg-terracotta-600 text-ivory-50 hover:bg-terracotta-700 shadow-editorial',
        sage: 'bg-sage-100 text-forest-900 border border-sage-200 hover:bg-sage-200/70',
        outline: 'border border-ivory-400 bg-ivory-50 text-charcoal-900 hover:bg-ivory-200/80 hover:border-forest-900/30',
        secondary: 'bg-ivory-200 text-charcoal-900 hover:bg-ivory-300',
        ghost: 'text-charcoal-600 hover:bg-ivory-200/80 hover:text-charcoal-900',
        link: 'text-forest-900 underline-offset-4 hover:underline',
        navy: 'bg-forest-900 text-ivory-100 hover:bg-forest-800 shadow-editorial',
      },
      size: {
        default: 'h-9 px-4 py-2',
        sm: 'h-8 rounded-md px-3 text-xs',
        lg: 'h-10 rounded-md px-6 text-sm',
        icon: 'h-9 w-9',
      },
    },
    defaultVariants: {
      variant: 'default',
      size: 'default',
    },
  }
);

export interface ButtonProps
  extends React.ButtonHTMLAttributes<HTMLButtonElement>,
    VariantProps<typeof buttonVariants> {
  asChild?: boolean;
}

const Button = React.forwardRef<HTMLButtonElement, ButtonProps>(
  ({ className, variant, size, asChild = false, ...props }, ref) => {
    const Comp = asChild ? Slot : 'button';
    return (
      <Comp
        className={cn(buttonVariants({ variant, size, className }))}
        ref={ref}
        {...props}
      />
    );
  }
);
Button.displayName = 'Button';

export { Button, buttonVariants };
