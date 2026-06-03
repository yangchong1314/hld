import React from 'react';
import type { Status } from '../lib/status';
import { LENS_ACTIVE, LENS_GLOW } from '../lib/status';
import './LampLens.css';

interface LampLensProps {
  status: Status;
  active: boolean;
  dimColor?: string;
  size?: 'sm' | 'md' | 'lg';
  className?: string;
  children?: React.ReactNode;
}

const LampLens: React.FC<LampLensProps> = ({
  status,
  active,
  dimColor,
  size = 'md',
  className = '',
  children,
}) => {
  const lit = active && status !== 'off';
  const backgroundColor = lit
    ? LENS_ACTIVE[status]
    : dimColor ?? '#2a2a32';

  return (
    <div className={`lamp-slot lamp-slot--${size} ${className}`.trim()}>
      <div className="lamp-bezel">
        <div
          className={`lamp-lens ${lit ? 'lamp-lens--lit' : 'lamp-lens--dim'}`}
          style={{
            backgroundColor,
            boxShadow: lit ? LENS_GLOW[status] : 'inset 0 2px 10px rgba(0,0,0,0.55)',
          }}
        >
          <div className="lamp-grille" aria-hidden />
          {children && <div className="lamp-content">{children}</div>}
        </div>
      </div>
    </div>
  );
};

export default LampLens;
