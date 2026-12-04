"""Extract separately painted logical icon cells with the first batch's pixel pipeline."""
import importlib.util
from pathlib import Path

ROOT=Path(__file__).resolve().parent
spec=importlib.util.spec_from_file_location("extract",ROOT.parent/"quality-rc32-weapons/extract_icons.py")
extract=importlib.util.module_from_spec(spec)
spec.loader.exec_module(extract)
extract.ROOT=ROOT
if __name__=="__main__":
    extract.make()
