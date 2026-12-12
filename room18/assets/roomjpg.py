from PIL import Image
src = r"C:\Users\wyb20\Documents\deepseek-harness\default-workspace\room18\assets\src\room-raw.jpg"
im = Image.open(src).convert("RGB")
w, h = im.size
nw = 1120; nh = round(h * nw / w)
im.resize((nw, nh), Image.LANCZOS).save(r"C:\Users\wyb20\Documents\deepseek-harness\default-workspace\room18\assets\room.jpg", "JPEG", quality=84, optimize=True, progressive=True)
import os
print("room.jpg", nw, nh, os.path.getsize(r"C:\Users\wyb20\Documents\deepseek-harness\default-workspace\room18\assets\room.jpg")//1024, "KB")
