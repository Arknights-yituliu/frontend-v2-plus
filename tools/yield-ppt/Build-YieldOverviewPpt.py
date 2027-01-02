#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""收益速览 PPT 组装器（macOS / Python 版）

配合组装收益速览PPT.command 使用。可用 --help 查看命令行参数。
"""

import argparse
import hashlib
import json
import os
import subprocess
import tempfile
import zipfile
from copy import deepcopy
from datetime import datetime

from lxml import etree
from PIL import Image
from pptx import Presentation
from pptx.opc.constants import RELATIONSHIP_TYPE as RT
from pptx.opc.packuri import PackURI
from pptx.oxml.ns import qn
from pptx.util import Pt

RT_SLIDE_LAYOUT = "http://schemas.openxmlformats.org/officeDocument/2006/relationships/slideLayout"
REL_NS = "{http://schemas.openxmlformats.org/officeDocument/2006/relationships}"

NAME_MAP = {"Picture": "图片", "TextBox": "文本框", "Chart": "图表"}

# 模板中左下角旧活动主视觉的图片哈希
DEFAULT_KV_OLD_HASHES = ["7b2dddee"]


def log(msg):
    print(msg, flush=True)


# ---------------------------------------------------------------- 素材
def resolve_asset(base_dir, rel_path, desc, required=True):
    if not rel_path:
        if required:
            raise ValueError(f"{desc} is required.")
        return None
    root = os.path.realpath(base_dir)
    path = os.path.realpath(os.path.join(root, rel_path))
    if os.path.isabs(rel_path) or os.path.commonpath([root, path]) != root:
        raise ValueError(f"{desc} 必须来自素材包内。")
    if not os.path.isfile(path):
        if required:
            raise ValueError(f"{desc} was not found: {rel_path}")
        log(f"[warn] {desc} unavailable, keep template content: {rel_path}")
        return None
    if os.path.splitext(path)[1].lower() not in (".png", ".jpg", ".jpeg", ".avif"):
        raise ValueError(f"{desc} must be PNG/JPG/AVIF: {rel_path}")
    return path


def prepare_image(path, temp_dir):
    """python-pptx 不支持 AVIF，macOS 下用 sips 转成 PNG。"""
    ext = os.path.splitext(path)[1].lower()
    if ext != ".avif":
        return path
    out = os.path.join(temp_dir, "activity-kv.png")
    try:
        subprocess.run(["sips", "-s", "format", "png", path, "--out", out],
                       check=True, capture_output=True)
    except (FileNotFoundError, subprocess.CalledProcessError) as exc:
        raise ValueError(f"无法解码 AVIF（请先转为 PNG）: {path}") from exc
    return out


def image_size(path):
    with Image.open(path) as im:
        return im.width, im.height


# ---------------------------------------------------------------- 形状
def aliases(name):
    out = [name]
    for en, zh in NAME_MAP.items():
        if name.startswith(en + " "):
            out.append(zh + name[len(en):])
        if name.startswith(zh + " "):
            out.append(en + name[len(zh):])
    return out


def find_shape(slide, name, desc):
    wanted = aliases(name)
    for sh in slide.shapes:
        if sh.name in wanted:
            return sh
    raise ValueError(f"{desc} is missing shape '{name}'. Available: {[s.name for s in slide.shapes]}")


def remove_shape_if_present(slide, name):
    wanted = aliases(name)
    for sh in list(slide.shapes):
        if sh.name in wanted:
            sh._element.getparent().remove(sh._element)
            return


def fit_contain(img_w, img_h, left, top, width, height):
    if img_w / img_h >= width / height:
        w, h = width, width * img_h / img_w
        return left, top + (height - h) / 2, w, h
    h, w = height, height * img_w / img_h
    return left + (width - w) / 2, top, w, h


def add_picture_at(slide, image, left, top, width, height, name, rotation=0.0, z_index=None):
    pic = slide.shapes.add_picture(image, int(left), int(top), int(width), int(height))
    if rotation:
        pic.rotation = rotation
    if name:
        pic._element.nvPicPr.cNvPr.set("name", name)
    if z_index is not None:
        sp_tree = slide.shapes._spTree
        sp_tree.remove(pic._element)
        sp_tree.insert(z_index, pic._element)
    return pic


def replace_with_picture(slide, shape_name, image, desc, mode="contain"):
    sh = find_shape(slide, shape_name, desc)
    left, top, width, height = sh.left, sh.top, sh.width, sh.height
    rotation = sh.rotation
    z_index = list(slide.shapes._spTree).index(sh._element)
    img_w, img_h = image_size(image)
    if mode == "contain":
        l, t, w, h = fit_contain(img_w, img_h, left, top, width, height)
    else:  # 宽度铺满，高度按比例
        l, t, w, h = left, top, width, width * img_h / img_w
    slide.shapes._spTree.remove(sh._element)
    return add_picture_at(slide, image, l, t, w, h, shape_name, rotation, z_index)


def set_run_rpr(run, source_rpr):
    r = run._r
    old = r.find(qn("a:rPr"))
    if old is not None:
        r.remove(old)
    if source_rpr is not None:
        r.insert(0, deepcopy(source_rpr))


def set_shape_text(slide, shape_name, text, desc):
    if not text:
        return
    tf = find_shape(slide, shape_name, desc).text_frame
    source_rpr = None
    for p in tf.paragraphs:
        if p.runs:
            source_rpr = p.runs[0]._r.find(qn("a:rPr"))
            break
    tf.text = text
    for p in tf.paragraphs:
        for run in p.runs:
            set_run_rpr(run, source_rpr)


def get_title_style_rprs(shape, desc):
    runs = [r for p in shape.text_frame.paragraphs for r in p.runs]
    if not runs:
        raise ValueError(f"{desc}: title shape '{shape.name}' contains no runs.")

    def sig(run):
        f = run.font
        try:
            color = run.font.color.rgb
        except Exception:
            color = None
        return (f.name, f.size, f.bold, f.italic, str(color))

    primary = runs[0]
    summary = primary
    base = sig(primary)
    for run in runs[1:]:
        if sig(run) != base:
            summary = run
            break
    return primary._r.find(qn("a:rPr")), summary._r.find(qn("a:rPr"))


def set_material_title_text(slide, shape_name, title, summary_text, desc):
    if not title and not summary_text:
        return
    sh = find_shape(slide, shape_name, desc)
    summary = summary_text or ""
    if title and summary.startswith(title):
        summary = summary[len(title):].lstrip()
    primary_text = title if not summary else f"{title} "
    primary_rpr, summary_rpr = get_title_style_rprs(sh, desc)

    tf = sh.text_frame
    for p in list(tf.paragraphs)[1:]:
        p._p.getparent().remove(p._p)
    p = tf.paragraphs[0]
    for r in list(p.runs):
        r._r.getparent().remove(r._r)

    run = p.add_run()
    run.text = primary_text
    set_run_rpr(run, primary_rpr)
    if summary:
        run2 = p.add_run()
        run2.text = summary
        set_run_rpr(run2, summary_rpr)


# ---------------------------------------------------------------- 幻灯片操作
def sld_id_for(prs, slide):
    for sld_id in prs.slides._sldIdLst:
        if prs.part.rels[sld_id.rId].target_part is slide.part:
            return sld_id
    raise ValueError("slide id not found")


def ensure_unique_partname(prs, part):
    """python-pptx 用 len(sldIdLst)+1 命名新页，删页后会与既有页重名，此处重新分配。"""
    used = {str(p.partname) for p in prs.part.package.iter_parts() if p is not part}
    n = 1
    while f"/ppt/slides/slide{n}.xml" in used:
        n += 1
    if str(part.partname) in used:
        part.partname = PackURI(f"/ppt/slides/slide{n}.xml")


def duplicate_slide(prs, source):
    new = prs.slides.add_slide(source.slide_layout)
    ensure_unique_partname(prs, new.part)
    src_part, new_part = source.part, new.part

    layout_rid = None
    for r_id, rel in new_part.rels.items():
        if rel.reltype == RT_SLIDE_LAYOUT:
            layout_rid = r_id

    mapping = {}
    for r_id, rel in src_part.rels.items():
        if rel.reltype == RT_SLIDE_LAYOUT:
            mapping[r_id] = layout_rid
        elif rel.is_external:
            mapping[r_id] = new_part.relate_to(rel.target_ref, rel.reltype, is_external=True)
        else:
            mapping[r_id] = new_part.relate_to(rel.target_part, rel.reltype)

    new_sld = new._element
    for child in list(new_sld):
        new_sld.remove(child)
    for child in source._element:
        new_sld.append(deepcopy(child))

    for el in new_sld.iter():
        for attr in list(el.attrib):
            if attr.startswith(REL_NS) and el.attrib[attr] in mapping:
                el.set(attr, mapping[el.attrib[attr]])

    src_id = sld_id_for(prs, source)
    new_id = sld_id_for(prs, new)
    prs.slides._sldIdLst.remove(new_id)
    idx = list(prs.slides._sldIdLst).index(src_id)
    prs.slides._sldIdLst.insert(idx + 1, new_id)
    new.__dict__.pop("shapes", None)
    return new


def delete_slide(prs, slide):
    sld_id = sld_id_for(prs, slide)
    r_id = sld_id.rId
    prs.slides._sldIdLst.remove(sld_id)
    prs.part.drop_rel(r_id)


def move_slide_before(prs, slide, target):
    sld_id = sld_id_for(prs, slide)
    prs.slides._sldIdLst.remove(sld_id)
    target_id = sld_id_for(prs, target)
    idx = list(prs.slides._sldIdLst).index(target_id)
    prs.slides._sldIdLst.insert(idx, sld_id)


# ---------------------------------------------------------------- 业务更新
DETAIL_IMAGE = ["Picture 1", "Picture 11", "Picture 3"]
CURVE_CHART = ["Chart 6", "Chart 6", "Chart 2"]
DETAIL_TITLE = ["TextBox 4", "TextBox 6", "TextBox 6"]
CURVE_TITLE = ["TextBox 5", "TextBox 2", "TextBox 5"]
DETAIL_ICON = ["Picture 2", "Picture 4", "Picture 5"]
CURVE_ICON = ["Picture 1", "Picture 1", "Picture 4"]
DETAIL_FOOTER = ["Picture 6", "Picture 7", "Picture 7"]
CURVE_FOOTER = ["Picture 3", "Picture 7", "Picture 6"]


def update_materials(tpl, materials, root):
    for i, m in enumerate(materials):
        detail_img = resolve_asset(root, m.get("detailImage"), f"Material {i+1} detail image", False)
        curve_img = resolve_asset(root, m.get("curveImage"), f"Material {i+1} curve image", False)
        icon_img = resolve_asset(root, m.get("iconImage"), f"Material {i+1} icon", False)
        rerun_img = resolve_asset(root, m.get("rerunImage"), f"Material {i+1} rerun indicator", False)
        title = m.get("title", "")
        summary = m.get("summaryText", title)

        detail_slide = tpl["materialDetails"][i]
        curve_slide = tpl["materialCurves"][i]

        if detail_img:
            replace_with_picture(detail_slide, DETAIL_IMAGE[i], detail_img, f"material {i+1} detail")
        if curve_img:
            replace_with_picture(curve_slide, CURVE_CHART[i], curve_img, f"material {i+1} curve")
        if icon_img:
            replace_with_picture(detail_slide, DETAIL_ICON[i], icon_img, f"material {i+1} detail icon")
            replace_with_picture(curve_slide, CURVE_ICON[i], icon_img, f"material {i+1} curve icon")
        if rerun_img:
            replace_with_picture(detail_slide, DETAIL_FOOTER[i], rerun_img, f"material {i+1} detail rerun")
            replace_with_picture(curve_slide, CURVE_FOOTER[i], rerun_img, f"material {i+1} curve rerun")

        set_material_title_text(detail_slide, DETAIL_TITLE[i], title, summary, f"material {i+1} detail")
        set_material_title_text(curve_slide, CURVE_TITLE[i], title, summary, f"material {i+1} curve")


def update_activity_store(tpl, cfg, root):
    if not cfg:
        return
    image = resolve_asset(root, cfg.get("image"), "Activity store image", False)
    if image:
        replace_with_picture(tpl["activityStore"], "Picture 9", image, "activity store")
    if cfg.get("title"):
        set_shape_text(tpl["activityStore"], "TextBox 5", cfg["title"], "activity store")


def update_pack_slides(prs, tpl, pages, root):
    if not pages:
        return
    existing = tpl["packPages"]
    targets = []
    for i in range(len(pages)):
        targets.append(existing[i] if i < len(existing) else duplicate_slide(prs, targets[-1]))
    for i in range(len(pages), len(existing)):
        delete_slide(prs, existing[i])

    for i, page in enumerate(pages):
        slide = targets[i]
        image = resolve_asset(root, page.get("image"), f"Pack page {i+1} image", False)
        if image:
            replace_with_picture(slide, "Picture 9", image, f"pack page {i+1}")
        if page.get("title"):
            set_shape_text(slide, "TextBox 3", page["title"], f"pack page {i+1}")
        if page.get("caption"):
            set_shape_text(slide, "TextBox 10", page["caption"], f"pack page {i+1}")


def update_cultivation(prs, tpl, pages, root):
    if not pages:
        return
    source_detail = tpl["cultivationDetail"]
    source_compact = tpl["cultivationCompact"]
    first_static = tpl["firstStaticAfterCultivation"]
    generated = []

    for page in pages:
        operators = page.get("operators") or []
        layout = page.get("layout") or "auto"
        if layout == "auto":
            layout = "compact" if len(operators) >= 3 else "detail"
        source = source_detail if layout == "detail" else source_compact
        slide = duplicate_slide(prs, source)

        image = resolve_asset(root, page.get("image"), "Cultivation page image", False)
        if image:
            for name in (("Picture 7", "Picture 5", "Picture 9") if layout == "detail"
                         else ("Picture 8", "Picture 2", "Picture 5")):
                remove_shape_if_present(slide, name)
            img_w, img_h = image_size(image)
            width = Pt(700)
            height = int(width * img_h / img_w)
            add_picture_at(slide, image, Pt(169), Pt(78), width, height, "")

        if page.get("caption"):
            set_shape_text(slide, "TextBox 6", page["caption"], "cultivation page")
        generated.append(slide)

    delete_slide(prs, tpl["excludedCultivation"])
    delete_slide(prs, source_detail)
    delete_slide(prs, source_compact)

    for slide in generated:
        move_slide_before(prs, slide, first_static)


def replace_kv(prs, image, old_hashes):
    """把版式/页面左下角的旧活动 KV 换成新图（居中裁剪填充）。"""
    iw, ih = image_size(image)
    img_part = prs.part.package.get_or_add_image_part(image)
    count = 0

    def replace(shape, part):
        blip = shape._element.find(".//" + qn("a:blip"))
        old_rid = blip.get(qn("r:embed"))
        rid = part.relate_to(img_part, RT.IMAGE)
        blip.set(qn("r:embed"), rid)
        fill = blip.getparent()
        for old in fill.findall(qn("a:srcRect")):
            fill.remove(old)
        w, h = shape.width, shape.height
        if w and h:
            img_ratio, frame_ratio = iw / ih, w / h
            rect = etree.Element(qn("a:srcRect"))
            if img_ratio > frame_ratio:
                c = int(round((1 - frame_ratio / img_ratio) / 2 * 100000))
                rect.set("l", str(c))
                rect.set("r", str(c))
            elif img_ratio < frame_ratio:
                c = int(round((1 - img_ratio / frame_ratio) / 2 * 100000))
                rect.set("t", str(c))
                rect.set("b", str(c))
            fill.insert(1, rect)
        # 旧图不再被引用时删除关系，避免旧 KV 继续留在包里
        root = shape._element.getroottree().getroot()
        if old_rid and not any(el.get(qn("r:embed")) == old_rid
                               for el in root.iter(qn("a:blip"))):
            part.drop_rel(old_rid)

    for layout in prs.slide_layouts:
        for sh in layout.shapes:
            if sh.shape_type == 13 and hashlib.md5(sh.image.blob).hexdigest()[:8] in old_hashes:
                replace(sh, layout.part)
                count += 1
    for slide in prs.slides:
        for sh in slide.shapes:
            if sh.shape_type == 13 and hashlib.md5(sh.image.blob).hexdigest()[:8] in old_hashes:
                replace(sh, slide.part)
                count += 1
    return count


def drop_unused_image_rels(prs):
    """删除页/版式中不再被任何图片引用的图片关系（移除形状后会残留）。"""
    parts = [s.part for s in prs.slides] + [l.part for l in prs.slide_layouts]
    for part in parts:
        used = {el.get(qn("r:embed")) for el in part._element.iter(qn("a:blip"))}
        for r_id, rel in list(part.rels.items()):
            if rel.reltype == RT.IMAGE and not rel.is_external and r_id not in used:
                part.drop_rel(r_id)


# ---------------------------------------------------------------- 入口
def newest(issue_dir, pattern, marker):
    cands = [os.path.join(issue_dir, n) for n in os.listdir(issue_dir)
             if n.endswith(pattern) and marker in n and not n.startswith("~$")
             and os.path.isfile(os.path.join(issue_dir, n))]
    return max(cands, key=os.path.getmtime) if cands else None


def main():
    ap = argparse.ArgumentParser(description="收益速览 PPT 组装器")
    ap.add_argument("issue_dir", help="本期工作目录")
    ap.add_argument("template", nargs="?", help="模板 pptx，默认取最新的 *模板*.pptx")
    ap.add_argument("output", nargs="?", help="输出文件名，默认 A<YY><MM>-收益速览-AS-<时间>.pptx")
    ap.add_argument("package", nargs="?", help="素材包 zip，默认取最新的 收益速览素材包-*.zip")
    ap.add_argument("--kv", help="活动主视觉图片（PNG/JPG/AVIF），用于替换左下角")
    ap.add_argument("--issue-code", help="期号，如 A2612；默认按当前年月生成")
    ap.add_argument("--kv-old-hash", action="append", default=[],
                    help="需替换的旧 KV 图片哈希前缀，可重复")
    args = ap.parse_args()

    now = datetime.now()
    issue_dir = os.path.abspath(args.issue_dir)
    code = args.issue_code or f"A{now:%y%m}"

    template_path = args.template or newest(issue_dir, ".pptx", "模板")
    if not template_path:
        raise ValueError("未找到模板 pptx（文件名需包含“模板”）")
    if not os.path.isabs(template_path):
        template_path = os.path.join(issue_dir, template_path)
    if not os.path.isfile(template_path):
        raise ValueError(f"模板文件不存在: {template_path}")

    package_path = args.package or newest(issue_dir, ".zip", "收益速览素材包")
    if not package_path:
        raise ValueError("未找到素材包 zip（文件名需包含“收益速览素材包”）")
    if not os.path.isabs(package_path):
        package_path = os.path.join(issue_dir, package_path)
    if not os.path.isfile(package_path):
        raise ValueError(f"素材包不存在: {package_path}")

    output_name = args.output or f"{code}-收益速览-AS-{now:%H%M}.pptx"
    output_path = output_name if os.path.isabs(output_name) else os.path.join(issue_dir, output_name)

    if not args.output:
        stem, ext = os.path.splitext(output_path)
        index = 2
        while os.path.exists(output_path):
            output_path = f"{stem}-{index}{ext}"
            index += 1
    log(f"本次素材包 {os.path.basename(package_path)}")

    with tempfile.TemporaryDirectory(prefix="yield-ppt-") as unpacked:
        assemble(args, package_path, template_path, output_path, unpacked, now, code)


def assemble(args, package_path, template_path, output_path, unpacked, now, code):
    issue_dir = os.path.abspath(args.issue_dir)
    with zipfile.ZipFile(package_path) as z:
        z.extractall(unpacked)

    manifest_path = os.path.join(unpacked, "yield-overview-manifest.json")
    if not os.path.isfile(manifest_path):
        raise ValueError(f"素材包内缺少 yield-overview-manifest.json: {package_path}")
    with open(manifest_path, encoding="utf-8") as f:
        manifest = json.load(f)

    materials = manifest.get("materials") or []
    pack_pages = manifest.get("packPages") or []
    cultivation_pages = manifest.get("cultivationPages") or []
    if not (2 <= len(materials) <= 3):
        raise ValueError("manifest 中材料数量必须为 2～3 个。")

    bundled_kv = manifest.get("activityKv")
    kv_path = args.kv
    if not kv_path and bundled_kv:
        kv_path = resolve_asset(unpacked, bundled_kv, "活动 KV")
    if not kv_path:
        log("[提醒] 本次未提供活动 KV，左下角将沿用模板图片。")
    for note in manifest.get("reviewNotes", []):
        log(f"[核对] {note}")
    prs = Presentation(template_path)

    def s(i):
        return prs.slides[i - 1]

    tpl = {
        "materialDetails": [s(i) for i in (5, 7, 9)],
        "materialCurves": [s(i) for i in (6, 8, 10)],
        "activityStore": s(14),
        "packPages": [s(i) for i in (15, 16, 17)],
        "excludedCultivation": s(20),
        "cultivationDetail": s(21),
        "cultivationCompact": s(22),
        "firstStaticAfterCultivation": s(23),
    }

    root = os.path.dirname(manifest_path)
    update_materials(tpl, materials, root)
    update_activity_store(tpl, manifest.get("activityStore"), root)
    update_pack_slides(prs, tpl, pack_pages, root)
    update_cultivation(prs, tpl, cultivation_pages, root)

    kv_count = 0
    if kv_path:
        kv_image = prepare_image(os.path.abspath(kv_path), unpacked)
        old_hashes = set(DEFAULT_KV_OLD_HASHES) | set(args.kv_old_hash or [])
        kv_count = replace_kv(prs, kv_image, old_hashes)

    drop_unused_image_rels(prs)
    # 验证完成再发布，避免在工作目录中留下半成品。
    with tempfile.TemporaryDirectory(dir=os.path.dirname(output_path)) as tmp:
        pending = os.path.join(tmp, "pending.pptx")
        prs.save(pending)
        with zipfile.ZipFile(pending) as archive:
            names = archive.namelist()
            if len(set(names)) != len(names) or archive.testzip() is not None:
                raise ValueError("PPT 中存在重名或损坏的部件，请检查模板和页数。")
        if len(Presentation(pending).slides) != len(prs.slides):
            raise ValueError("组装后页数校验失败。")
        if kv_path and not kv_count:
            raise ValueError("未找到需要替换的旧活动 KV，请检查模板或 --kv-old-hash。")
        os.replace(pending, output_path)

    report = {
        "generatedAt": now.isoformat(),
        "issueCode": code,
        "manifest": os.path.basename(manifest_path),
        "template": os.path.basename(template_path),
        "package": os.path.basename(package_path),
        "output": os.path.basename(output_path),
        "slides": len(prs.slides),
        "materials": len(materials),
        "packPages": len(pack_pages),
        "cultivationPages": len(cultivation_pages),
        "kvSource": os.path.basename(kv_path) if kv_path else "",
        "kvReplaced": kv_count,
        "reviewNotes": manifest.get("reviewNotes", []),
    }
    with open(os.path.join(issue_dir, "yield-overview-build-report.json"), "w", encoding="utf-8") as f:
        json.dump(report, f, ensure_ascii=False, indent=2)
    log(json.dumps(report, ensure_ascii=False, indent=2))


if __name__ == "__main__":
    main()
