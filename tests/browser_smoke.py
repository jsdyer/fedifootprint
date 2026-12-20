"""Exercise the production output at its project subpath on a phone and without JavaScript."""
from functools import partial
from http.server import SimpleHTTPRequestHandler,ThreadingHTTPServer
import json
import os
from pathlib import Path
import shutil
from tempfile import TemporaryDirectory
import threading
from playwright.sync_api import sync_playwright

ROOT=Path(__file__).resolve().parents[1]
class Quiet(SimpleHTTPRequestHandler):
    def log_message(self,*args):
        pass

def main():
    with TemporaryDirectory() as t:
        shutil.copytree(ROOT/"dist",Path(t)/"fedifootprint")
        server=ThreadingHTTPServer(("127.0.0.1",0),partial(Quiet,directory=t))
        threading.Thread(target=server.serve_forever,daemon=True).start()
        try:
            with sync_playwright() as p:
                browser=p.chromium.launch(executable_path=os.environ.get("CHROMIUM_BIN"))
                base=f"http://127.0.0.1:{server.server_port}/fedifootprint/"
                phone=browser.new_page(viewport={"width":390,"height":844})
                errors=[];phone.on("pageerror",lambda e:errors.append(str(e)))
                phone.goto(base);phone.locator(".bar").first.wait_for()
                assert phone.locator("#country").input_value()=="Canada"
                assert phone.locator("#country").bounding_box()["y"]<844
                assert phone.locator(".card").count()==2
                assert phone.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                screenshots=ROOT/"browser-checks";screenshots.mkdir(exist_ok=True)
                phone.screenshot(path=str(screenshots/"mobile.png"))
                weeks=phone.locator("#week option").all_text_contents()
                assert phone.locator("#later").is_disabled()
                phone.locator("#earlier").click()
                assert phone.locator("#week").input_value()==weeks[1]
                assert "week="+weeks[1] in phone.url
                assert weeks[1] in phone.locator("#result a[href$='.json.gz']").get_attribute("href")
                phone.reload()
                phone.wait_for_selector("#rank-controls:visible")
                assert phone.locator("#week").input_value()==weeks[1]
                phone.locator(".country-links").first.get_by_role("link",name="Rank software in Canada",exact=False).click()
                phone.wait_for_selector("#rank-controls:visible")
                assert phone.locator("#rank-week").input_value()==weeks[1]
                assert phone.locator("#focus").input_value()=="Canada"
                assert phone.locator("#view").input_value()=="software"
                phone.goto(base)
                phone.wait_for_selector("#rank-controls:visible")
                phone.select_option("#week",weeks[-1])
                assert phone.locator("#earlier").is_disabled()
                phone.locator("#later").click()
                assert phone.locator("#week").input_value()==weeks[-2]
                phone.select_option("#week",weeks[0])
                phone.select_option("#other","Canada")
                assert phone.locator(".card").count()==1
                phone.select_option("#country","France")
                assert "country=France" in phone.url
                phone.reload();phone.locator(".bar").first.wait_for()
                assert phone.locator("#country").input_value()=="France"
                phone.select_option("#week",index=1)
                phone.locator("#result a",has_text="See this weekly export").click()
                assert "Fediverse hosting on" in phone.locator("h1").inner_text()
                assert "separate exports" in phone.locator("body").inner_text()
                phone.get_by_role("link",name="All records").click()
                phone.get_by_role("link",name="Mastodon",exact=True).last.click()
                assert "Mastodon" in phone.locator("h1").inner_text()
                plain=browser.new_page(java_script_enabled=False)
                plain.goto(base)
                plain.get_by_role("link",name="Read the country record").first.click()
                assert "Canada" in plain.locator("h1").inner_text()
                assert "Largest reporting domains" in plain.locator("body").inner_text()
                for tab in (phone, plain):
                    tab.goto(base+"records/software/pixelfed/#hosting-mix")
                    band=tab.locator(".mix-week").last
                    assert band.locator(".metric-active").is_visible()
                    tab.locator('label[for="mix-servers"]').click()
                    assert band.locator(".metric-servers").is_visible() and not band.locator(".metric-active").is_visible()
                    band.locator("summary").focus()
                    tab.keyboard.press("Enter")
                    assert band.locator("table").is_visible()
                    assert band.locator(".mix-evidence a").get_attribute("href").endswith(".json.gz")
                    assert tab.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                phone.goto(base+"records/software/yojo-art/")
                archive=json.loads((ROOT/"dist/data/archive.json").read_text())["editions"]
                rows_by_date={date:[row for row in ed["countries"] if row[1]=="yojo-art"] for date,ed in archive.items()}
                phone.locator('label[for="mix-servers"]').click()
                for date, rows in rows_by_date.items():
                    edition=phone.locator(".mix-week").filter(has=phone.locator(f'time[datetime="{date}"]'))
                    if not rows:
                        assert edition.locator(".metric-servers").text_content().startswith("No row in export")
                    elif sum(row[4] for row in rows)==0:
                        assert edition.locator(".metric-active").text_content().startswith("Zero reported activity")
                plain.goto(base+"records/rankings/")
                assert plain.locator(".board").count()==3
                plain.locator(".board summary").first.click()
                assert plain.locator(".history").first.is_visible()
                for width in (320,1200):
                    phone.set_viewport_size({"width":width,"height":850})
                    phone.goto(base)
                    phone.get_by_role("link",name="Rank software",exact=True).click()
                    phone.wait_for_selector("#rank-controls:visible")
                    phone.locator(".leaders summary").first.click()
                    assert phone.locator(".history a").nth(1).get_attribute("href").endswith(".json.gz")
                    phone.locator(".rest > summary").click()
                    phone.locator(".rest li").first.wait_for()
                    phone.select_option("#order","servers")
                    assert "order=servers" in phone.url
                    phone.select_option("#view","domains")
                    phone.select_option("#scope","country")
                    assert phone.locator("#focus").input_value()=="Canada"
                    assert "reported activity" in phone.locator(".board").inner_text()
                    phone.reload()
                    phone.wait_for_selector("#rank-controls:visible")
                    assert phone.locator("#focus").input_value()=="Canada"
                    assert phone.evaluate("document.documentElement.scrollWidth <= window.innerWidth")
                    phone.select_option("#view","countries")
                    phone.locator(".leaders").first.get_by_role("link",name="Software here").first.click()
                    phone.wait_for_selector("#rank-controls:visible")
                    assert phone.locator("#view").input_value()=="software"
                    assert phone.locator("#focus").input_value()
                assert not errors,errors
                browser.close()
        finally:
            server.shutdown()
    print("Browser checks passed")
if __name__=="__main__":main()
