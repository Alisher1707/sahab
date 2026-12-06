import { Eye, EyeOff } from 'lucide-react';
import { useState } from 'react';

import { Button } from './Button';
import { TextInput } from './TextInput';

export function PasswordInput({ showLabel, hideLabel, ...props }) {
  const [visible, setVisible] = useState(false);

  return (
    <TextInput
      type={visible ? 'text' : 'password'}
      autoComplete="current-password"
      endContent={
        <Button
          variant="flat"
          iconOnly
          aria-label={visible ? hideLabel : showLabel}
          aria-pressed={visible}
          onClick={() => setVisible((value) => !value)}
          className="text-primary"
        >
          {visible ? <Eye size={18} /> : <EyeOff size={18} />}
        </Button>
      }
      {...props}
    />
  );
}
