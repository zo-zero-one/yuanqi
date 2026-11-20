"""Earn both kiln techniques in one production opening. Optionally save frames at 10 game fps."""
import argparse
from pathlib import Path
from playwright.sync_api import sync_playwright
from browser_kiln import Game, CLOSE, DRAW, PLANT


def run(shots, frames):
    if frames: frames.mkdir(parents=True, exist_ok=True)
    errors = []
    with sync_playwright() as pw:
        browser = pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        ctx = browser.new_context(viewport={'width':1040,'height':680}, locale='zh-CN', reduced_motion='reduce')
        try:
            g = Game(ctx, errors, shots, False)
            g.p.emulate_media(reduced_motion='no-preference')
            g.equip_kiln(); g.fight(clock=None); g.leave(); g.fight()
            seen = []; count = 0; pre_cut_cooldown = False
            for frame in range(1, 156):
                if frame == 1: g.p.keyboard.press('q')
                if frame == 107: g.p.keyboard.down('d'); g.p.keyboard.press('q')
                if frame == 141: g.p.keyboard.press('Space')
                if frame == 144: g.p.keyboard.press('q'); g.p.keyboard.up('d')
                g.tick(); h = g.hud()
                if h['cue'] and (not seen or h['cue'] != seen[-1]): seen.append(h['cue'])
                if frame in (25,45,143,147): g.shot(f'book-frame-{frame:03}')
                if frame == 143:
                    pre_cut_cooldown = '冷却' in g.control('dash').get_attribute('aria-label')
                if frames and frame % 2:
                    g.p.screenshot(path=str(frames/f'{count:04}.jpg'),type='jpeg',quality=90); count+=1
            assert seen.count(PLANT) == 2 and seen.count(DRAW) == seen.count(CLOSE) == 1, seen
            g.p.keyboard.press('Escape'); book = g.p.locator('[data-kiln-book]')
            assert book.get_attribute('data-kiln-book')=='2/2', (book.inner_text(),seen,h)
            assert book.locator('[data-complete=true]').count()==2
            assert pre_cut_cooldown and '就绪' in g.control('dash').get_attribute('aria-label')
            g.p.locator('.ew-field-dialog').evaluate('el=>Promise.all(el.getAnimations().map(a=>a.finished))')
            g.shot('book-earned-both'); g.no_record()
            if frames: g.p.screenshot(path=str(frames/'journal.jpg'),type='jpeg',quality=91)
            assert not errors, errors
            print('PASS same opening, full-seal close then double-cut draw; two marks, spent dash refreshed; no journal or test-state edits.')
        finally:
            ctx.close(); browser.close()


if __name__=='__main__':
    ap=argparse.ArgumentParser(); ap.add_argument('--shots',type=Path); ap.add_argument('--frames',type=Path)
    args=ap.parse_args(); run(args.shots,args.frames)
