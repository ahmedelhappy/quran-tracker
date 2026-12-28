import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { FiEye, FiEyeOff } from 'react-icons/fi';
import Tooltip from '../Tooltip';
import { inputCls } from './styles';

// A password box with show / hide. The button is as tall as the field, so it is
// a full target, and the text keeps clear of it.
export default function PasswordInput({ className = '', ref, ...rest }) {
  const { t } = useTranslation();
  const [show, setShow] = useState(false);
  const Icon = show ? FiEyeOff : FiEye;
  return (
    <div className="relative">
      <input ref={ref} type={show ? 'text' : 'password'} className={`${inputCls} pe-12 ${className}`} {...rest} />
      <Tooltip label={show ? t('tooltips.hidePassword') : t('tooltips.showPassword')} className="absolute inset-y-0 end-0">
        <button
          type="button"
          onClick={() => setShow((s) => !s)}
          aria-pressed={show}
          aria-label={t('tooltips.showPassword')}
          className="h-full w-11 inline-flex items-center justify-center rounded-e-xl text-muted hover:text-ink transition-colors"
        >
          <Icon className="w-[18px] h-[18px]" aria-hidden="true" />
        </button>
      </Tooltip>
    </div>
  );
}
