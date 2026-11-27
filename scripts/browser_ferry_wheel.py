"""Compare the same mouse throw in two production expeditions from one earned court save."""
import argparse
from pathlib import Path

from playwright.sync_api import sync_playwright
from browser_moorings import begin, expedition
from browser_smoke import load


def film(page, side, frames):
    def tick(n):
        page.evaluate('n=>framesFor(n)',n)

    def capture(i):
        if frames:
            folder=frames/side
            folder.mkdir(parents=True,exist_ok=True)
            page.screenshot(path=str(folder/f'{i:03}.jpg'),type='jpeg',quality=91)

    tick(37)  # Let the raven lock on to the starting position.
    page.keyboard.down('d')
    tick(32)
    page.keyboard.up('d')
    tick(30)
    meter=page.get_by_role('meter',name='渡火鸦生命')
    before=meter.get_attribute('aria-valuenow')
    page.mouse.move(590,525)
    capture(0)
    page.mouse.down()
    tick(1)
    page.mouse.up()
    if side=='cross':
        page.keyboard.down('a')
    for i in range(1,24):
        tick(3)
        capture(i)
    if side=='cross':
        page.keyboard.up('a')
    after=meter.get_attribute('aria-valuenow')
    assert page.locator('[data-raven=perch]').count()
    assert before and after
    return int(before),int(after)


def run(frames):
    with sync_playwright() as pw:
        browser=pw.chromium.launch(args=['--enable-unsafe-swiftshader'])
        options={'viewport':{'width':1040,'height':680},'locale':'zh-CN'}
        errors=[]
        ctx=browser.new_context(**options)
        page=load(ctx,errors)
        begin(page)
        expedition(page)
        page.get_by_role('button',name='返回营地').click()
        page.get_by_role('button',name='猎装工坊').click()
        page.locator('[data-frame-choice=wheel]').click()
        page.locator('.ew-forge-equip').click()
        save=ctx.storage_state()
        ctx.close()
        results={}
        for side in ('still','cross'):
            ctx=browser.new_context(**options,storage_state=save)
            page=load(ctx,errors)
            begin(page)
            expedition(page,ferry=True,stop_at_finale=True)
            results[side]=film(page,side,frames)
            ctx.close()
        still,miss=results['still']
        cross,hit=results['cross']
        assert still==cross==miss and hit<cross,results
        assert not errors, errors
        print('PASS: identical throw, two returns.',results)
        browser.close()


if __name__=='__main__':
    parser=argparse.ArgumentParser()
    parser.add_argument('--frames',type=Path)
    run(parser.parse_args().frames)
