import { createHash, randomInt, timingSafeEqual } from 'node:crypto';
import { createCanvas, loadImage, type SKRSContext2D } from '@napi-rs/canvas';
import { CaptchaGenerator } from 'captcha-canvas';
import { config } from '../../../config.ts';

const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const width = 340;
const height = 104;
const inset = 4;
const radius = (height - inset * 2) / 2;

function hashAnswer(answer: string): Buffer {
  return createHash('sha256').update(answer.trim().toUpperCase()).digest();
}

function drawCapsule(context: SKRSContext2D): void {
  context.beginPath();
  context.moveTo(inset + radius, inset);
  context.lineTo(width - inset - radius, inset);
  context.quadraticCurveTo(width - inset, inset, width - inset, inset + radius);
  context.lineTo(width - inset, height - inset - radius);
  context.quadraticCurveTo(width - inset, height - inset, width - inset - radius, height - inset);
  context.lineTo(inset + radius, height - inset);
  context.quadraticCurveTo(inset, height - inset, inset, height - inset - radius);
  context.lineTo(inset, inset + radius);
  context.quadraticCurveTo(inset, inset, inset + radius, inset);
  context.closePath();
}

async function renderCaptcha(answer: string): Promise<Buffer> {
  const challenge = new CaptchaGenerator({ width, height })
    .setCaptcha(
      answer.split('').map((character, index) => ({
        text: character,
        color: index % 2 === 0 ? '#F5F7F1' : config.branding.color,
        size: 43,
        rotate: 4,
        skew: false,
      })),
    )
    .setTrace({ color: config.branding.color, size: 2, opacity: 0.18 })
    .setDecoy({ total: 5, color: config.branding.color, size: 13, opacity: 0.1 });
  const generated = await loadImage(await challenge.generate());
  const canvas = createCanvas(width, height);
  const context = canvas.getContext('2d');

  context.fillStyle = '#172015';
  drawCapsule(context);
  context.fill();

  context.save();
  drawCapsule(context);
  context.clip();
  context.drawImage(generated, 10, 4, width - 20, height - 8);
  context.restore();

  context.strokeStyle = config.branding.color;
  context.lineWidth = 2;
  drawCapsule(context);
  context.stroke();

  return canvas.toBuffer('image/png');
}

export async function createCaptcha(): Promise<{ answerHash: Buffer; image: Buffer }> {
  const answer = Array.from({ length: 5 }, () => alphabet[randomInt(alphabet.length)]).join('');
  return { answerHash: hashAnswer(answer), image: await renderCaptcha(answer) };
}

export function matchesCaptcha(candidate: string, answerHash: Buffer): boolean {
  return timingSafeEqual(hashAnswer(candidate), answerHash);
}
