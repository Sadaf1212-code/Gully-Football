import { TOUCH_BUTTONS, TOUCH_CONFIG, type TouchButtonLayout } from '../config/touch';
import type { Command } from './commands';
import { renderTouchIcon, type TouchIconKey } from './touchIcons';
import {
  buildTouchCommand,
  createTouchControllerState,
  endButton,
  endJoystick,
  moveButton,
  moveJoystick,
  startButton,
  startJoystick,
  type TouchSlot,
} from './touchState';

export interface TouchInput {
  readCommand(): Command;
  setHasBall(hasBall: boolean): void;
  dispose(): void;
}

interface ButtonElements {
  el: HTMLButtonElement;
  icon: HTMLSpanElement;
  label: HTMLSpanElement;
}

/** Creates landscape multi-touch joystick and curved action buttons. */
export function createTouchInput(container: HTMLElement): TouchInput {
  const state = createTouchControllerState();

  const layer = document.createElement('div');
  layer.style.cssText =
    'position:fixed;inset:0;pointer-events:none;z-index:20;touch-action:none;user-select:none;-webkit-user-select:none';
  container.appendChild(layer);

  // Bottom-left translucent joystick
  const joyBase = document.createElement('div');
  joyBase.style.cssText = [
    'position:absolute',
    `left:calc(${TOUCH_CONFIG.joystickLeft}px + env(safe-area-inset-left))`,
    `bottom:calc(${TOUCH_CONFIG.joystickBottom}px + env(safe-area-inset-bottom))`,
    `width:${TOUCH_CONFIG.joystickSize}px`,
    `height:${TOUCH_CONFIG.joystickSize}px`,
    'border-radius:50%',
    'background:rgba(255,255,255,0.12)',
    'border:2px solid rgba(255,255,255,0.28)',
    'pointer-events:auto',
    'touch-action:none',
  ].join(';');

  const knob = document.createElement('div');
  knob.style.cssText = [
    'position:absolute',
    'left:50%',
    'top:50%',
    `width:${TOUCH_CONFIG.knobSize}px`,
    `height:${TOUCH_CONFIG.knobSize}px`,
    'margin-left:-' + TOUCH_CONFIG.knobSize / 2 + 'px',
    'margin-top:-' + TOUCH_CONFIG.knobSize / 2 + 'px',
    'border-radius:50%',
    'background:rgba(255,255,255,0.45)',
    'box-shadow:0 2px 8px rgba(0,0,0,0.35)',
    'pointer-events:none',
  ].join(';');
  joyBase.appendChild(knob);
  layer.appendChild(joyBase);

  const syncKnob = (): void => {
    knob.style.transform = `translate(${state.joystickOffset.x}px, ${state.joystickOffset.y}px)`;
  };

  joyBase.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    joyBase.setPointerCapture(e.pointerId);
    const rect = joyBase.getBoundingClientRect();
    startJoystick(state, e.pointerId, rect.left + rect.width / 2, rect.top + rect.height / 2);
    moveJoystick(state, e.pointerId, e.clientX, e.clientY);
    syncKnob();
  });
  joyBase.addEventListener('pointermove', (e) => {
    moveJoystick(state, e.pointerId, e.clientX, e.clientY);
    syncKnob();
  });
  const onJoyEnd = (e: PointerEvent): void => {
    endJoystick(state, e.pointerId);
    syncKnob();
  };
  joyBase.addEventListener('pointerup', onJoyEnd);
  joyBase.addEventListener('pointercancel', onJoyEnd);

  const buttons: Record<TouchSlot, ButtonElements> = {
    sprint: makeButton(layer, 'sprint', TOUCH_BUTTONS.sprint, 'rgba(56,189,248,0.26)', '#38bdf8'),
    shoot: makeButton(layer, 'shoot', TOUCH_BUTTONS.shoot, 'rgba(244,63,94,0.28)', '#fb7185'),
    through: makeButton(layer, 'through', TOUCH_BUTTONS.through, 'rgba(250,204,21,0.24)', '#fde047'),
    pass: makeButton(layer, 'pass', TOUCH_BUTTONS.pass, 'rgba(53,242,160,0.24)', '#35f2a0'),
    switch: makeButton(layer, 'switch', TOUCH_BUTTONS.switch, 'rgba(226,232,240,0.22)', '#e2e8f0'),
  };

  for (const [slot, btn] of Object.entries(buttons) as Array<[TouchSlot, ButtonElements]>) {
    btn.el.addEventListener('pointerdown', (e) => {
      e.preventDefault();
      btn.el.setPointerCapture(e.pointerId);
      startButton(state, e.pointerId, slot, e.clientX, e.clientY);
      btn.el.style.transform = 'scale(0.93)';
    });
    btn.el.addEventListener('pointermove', (e) => {
      moveButton(state, e.pointerId, e.clientX, e.clientY);
    });
    const onBtnEnd = (e: PointerEvent): void => {
      endButton(state, e.pointerId);
      btn.el.style.transform = 'scale(1)';
    };
    btn.el.addEventListener('pointerup', onBtnEnd);
    btn.el.addEventListener('pointercancel', onBtnEnd);
  }

  const updateLabels = (): void => {
    const attack = state.hasBall;
    setBtnVisual(buttons.shoot, attack ? 'shoot' : 'tackle', attack ? 'SHOOT' : 'TACKLE');
    setBtnVisual(buttons.through, attack ? 'through' : 'slide', attack ? 'THROUGH' : 'SLIDE');
    setBtnVisual(buttons.pass, attack ? 'pass' : 'pressure', attack ? 'PASS' : 'PRESSURE');
    setBtnVisual(buttons.sprint, 'sprint', 'SPRINT');
    setBtnVisual(buttons.switch, attack ? 'shield' : 'switch', attack ? 'SHIELD' : 'SWITCH');
    buttons.switch.el.style.display = 'flex';
  };
  updateLabels();

  return {
    readCommand(): Command {
      return buildTouchCommand(state);
    },
    setHasBall(hasBall: boolean): void {
      if (state.hasBall === hasBall) return;
      state.hasBall = hasBall;
      updateLabels();
    },
    dispose(): void {
      layer.remove();
    },
  };
}

function makeButton(
  parent: HTMLElement,
  slot: TouchSlot,
  layout: TouchButtonLayout,
  bg: string,
  border: string,
): ButtonElements {
  const el = document.createElement('button');
  el.type = 'button';
  el.dataset.slot = slot;
  el.style.cssText = [
    'position:absolute',
    `right:calc(${layout.right}px + env(safe-area-inset-right))`,
    `bottom:calc(${layout.bottom}px + env(safe-area-inset-bottom))`,
    `width:${layout.size}px`,
    `height:${layout.size}px`,
    'border-radius:50%',
    `background:${bg}`,
    `border:2px solid ${border}`,
    'color:#f8fafc',
    'display:flex',
    'flex-direction:column',
    'align-items:center',
    'justify-content:center',
    'gap:2px',
    'padding:0',
    'pointer-events:auto',
    'touch-action:none',
    'transition:transform 0.06s ease',
  ].join(';');

  const icon = document.createElement('span');
  icon.style.cssText = 'display:flex;line-height:0;pointer-events:none';
  const label = document.createElement('span');
  label.style.cssText = 'font-size:9px;font-weight:700;letter-spacing:0.04em;pointer-events:none';

  el.append(icon, label);
  parent.appendChild(el);
  return { el, icon, label };
}

function setBtnVisual(btn: ButtonElements, iconKey: TouchIconKey, text: string): void {
  btn.icon.innerHTML = renderTouchIcon(iconKey);
  btn.label.textContent = text;
}
