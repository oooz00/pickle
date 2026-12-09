/* Generated from data/ingredients.json by tools/build_data_js.py.
 * Do not edit by hand: change the JSON, then re-run the builder.
 */
window.CMG_DATA = {
  "meta": {
    "dataset": "Cosmetic Margin Guard — ingredient, regulatory and unit-economics seed",
    "version": "1.0.0",
    "updated": "2026-12-09",
    "currency": "USD",
    "price_basis": "Indicative 2025–2026 bulk (per kg, FOB Asia/Europe) benchmarks. Editable in the app; replace with your own supplier quotes before filing.",
    "regulatory_basis": "EU: Regulation (EC) No 1223/2009 (Annexes II, III, V, VI), consolidated. US: FD&C Act as amended by MoCRA (2022), FDA cosmetics rules, OTC sunscreen monograph. KR: 화장품법, 화장품 안전기준 등에 관한 규정, 기능성화장품 심사에 관한 규정.",
    "disclaimer": "Demo data for decision support, not legal advice. Limits change with amendments; the app checks a curated snapshot and flags what must be re-verified with the official text or a regulatory consultant.",
    "sources": [
      "Regulation (EC) No 1223/2009, Annex III #98 (salicylic acid), #325 (BHT), #376 (Vitamin A); Annex V #29 (phenoxyethanol), #57 (MIT); Annex II #1670 (zinc pyrithione)",
      "Commission Regulation (EU) 2024/996 (Vitamin A, alpha-arbutin, arbutin, kojic acid)",
      "Commission Regulation (EU) 2021/1902 (zinc pyrithione prohibition from 1 March 2022)",
      "Commission Regulation (EU) 2017/1224 (MIT 0.0015% rinse-off)",
      "US FDA: MoCRA facility registration / product listing; 21 CFR 352 OTC sunscreen monograph",
      "식약처 기능성화장품 심사에 관한 규정 [별표 4]; 화장품 안전기준 등에 관한 규정 [별표 2]",
      "HS 3304 duty: EU CN/TARIC 3304 third-country duty, US HTS 3304.99.50 general rate Free (US Census measured effective rate ≈10.5% on 12-month imports to Oct 2026), KR 8% MFN"
    ]
  },
  "markets": [
    {
      "id": "eu",
      "name": "EU",
      "flag": "",
      "regime": "CPNP notification + Responsible Person in the EU",
      "vat": 0.2,
      "duty": 0.0,
      "dutyNote": "CN 3304 third-country duty 0% (TARIC, 2026). Historic sub-lines at 6.5% — confirm your 10-digit code.",
      "complianceCost": 1200,
      "note": "Cosmetic product; safety report (CPSR) + PIF required.",
      "tradeTerms": 0.15,
      "tradeNote": "Listing fees, promo co-op and returns. The retailer's own margin sits between sell-in and shelf price and is not a brand cost."
    },
    {
      "id": "us",
      "name": "US",
      "flag": "",
      "regime": "MoCRA facility registration & product listing (FDA)",
      "vat": 0.0,
      "duty": 0.105,
      "dutyNote": "HTS 3304.99.50 general rate Free, but additional measures apply — US Census measured ≈10.5% effective duty in the 12 months to Oct 2026.",
      "complianceCost": 900,
      "note": "Cosmetic — except sunscreen and acne products, which are OTC drugs.",
      "tradeTerms": 0.2,
      "tradeNote": "Listing fees, promo co-op and returns. The retailer's own margin sits between sell-in and shelf price and is not a brand cost."
    },
    {
      "id": "kr",
      "name": "KR",
      "flag": "",
      "regime": "책임판매업자 + 기능성화장품 심사·보고 (MFDS)",
      "vat": 0.1,
      "duty": 0.08,
      "dutyNote": "HS 3304 MFN 8%; KORUS / EU-Korea FTA can reduce to 0% with origin proof.",
      "complianceCost": 700,
      "note": "Functional claims (whitening, wrinkle, acne, UV) need review or report.",
      "tradeTerms": 0.12,
      "tradeNote": "Listing fees, promo co-op and returns. The retailer's own margin sits between sell-in and shelf price and is not a brand cost."
    }
  ],
  "productTypes": [
    {
      "id": "leaveOnFace",
      "name": "Leave-on — face serum / cream",
      "euLimitClass": "generic",
      "rinseOff": false,
      "nameKo": "리브온 — 페이스 세럼/크림"
    },
    {
      "id": "bodyLotion",
      "name": "Leave-on — body lotion",
      "euLimitClass": "bodyLotion",
      "rinseOff": false,
      "nameKo": "리브온 — 바디로션"
    },
    {
      "id": "sunscreen",
      "name": "Leave-on — sunscreen",
      "euLimitClass": "generic",
      "rinseOff": false,
      "isUv": true,
      "nameKo": "리브온 — 선스크린"
    },
    {
      "id": "rinseOff",
      "name": "Rinse-off — cleanser / wash",
      "euLimitClass": "rinseOff",
      "rinseOff": true,
      "nameKo": "린스오프 — 클렌저/워시"
    },
    {
      "id": "hairRinseOff",
      "name": "Rinse-off — shampoo / scalp",
      "euLimitClass": "hairRinseOff",
      "rinseOff": true,
      "nameKo": "린스오프 — 샴푸/두피"
    }
  ],
  "claims": [
    {
      "id": "none",
      "name": "No functional claim",
      "nameKo": "효능 표시 없음"
    },
    {
      "id": "whitening",
      "name": "Brightening / whitening",
      "nameKo": "미백·톤 개선"
    },
    {
      "id": "wrinkle",
      "name": "Wrinkle improvement",
      "nameKo": "주름 개선"
    },
    {
      "id": "acne",
      "name": "Acne-prone skin",
      "nameKo": "여드름성 피부"
    },
    {
      "id": "uv",
      "name": "UV protection (SPF/PA)",
      "nameKo": "자외선 차단 (SPF/PA)"
    },
    {
      "id": "dandruff",
      "name": "Anti-dandruff",
      "nameKo": "비듬 케어"
    }
  ],
  "ingredients": [
    {
      "id": "water",
      "inci": "Aqua",
      "ko": "정제수",
      "category": "Solvent",
      "fn": "Vehicle",
      "price": 0.02,
      "priceNote": "Purified water, in-house",
      "typical": 60,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "glycerin",
      "inci": "Glycerin",
      "ko": "글리세린",
      "category": "Humectant",
      "fn": "Humectant",
      "price": 2.4,
      "priceNote": "99.5% USP/vegetable",
      "typical": 6,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No concentration limit.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No concentration limit.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No concentration limit.",
          "ref": "—"
        }
      }
    },
    {
      "id": "butylene-glycol",
      "inci": "Butylene Glycol",
      "ko": "부틸렌글라이콜",
      "category": "Humectant",
      "fn": "Humectant / solvent",
      "price": 5.2,
      "priceNote": "1,3-BG, cosmetic grade",
      "typical": 4,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No concentration limit.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No concentration limit.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No concentration limit.",
          "ref": "—"
        }
      }
    },
    {
      "id": "niacinamide",
      "inci": "Niacinamide",
      "ko": "나이아신아마이드",
      "category": "Active",
      "fn": "Barrier / tone evening",
      "price": 19,
      "priceNote": "99.5% cosmetic grade",
      "typical": 3,
      "claims": {
        "whitening": {
          "kr": {
            "min": 2,
            "max": 5
          }
        }
      },
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction in Annex III. Claim substantiation required.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction; MoCRA safety substantiation.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 5
          },
          "claimOnly": true,
          "note": "2–5% qualifies as a whitening functional ingredient (고시 원료). Above 5% needs a 별규/심사 route.",
          "ref": "기능성화장품 심사에 관한 규정 [별표 4]"
        }
      }
    },
    {
      "id": "retinol",
      "inci": "Retinol",
      "ko": "레티놀",
      "category": "Active",
      "fn": "Cell turnover / wrinkle",
      "price": 2600,
      "priceNote": "All-trans retinol crystal; stabilised 50C dispersion ≈ $320/kg",
      "typical": 0.1,
      "volatile": true,
      "claims": {
        "wrinkle": {
          "kr": {
            "min": 0,
            "max": 0.25
          }
        }
      },
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 0.3,
            "bodyLotion": 0.05
          },
          "unit": "% retinol equivalent",
          "note": "0.3% RE in leave-on / rinse-off; 0.05% RE in body lotion. Label: 'Contains Vitamin A. Consider your daily intake before use.'",
          "ref": "Annex III #376 (Reg. (EU) 2024/996), applies 1 Nov 2025"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No FDA concentration limit for cosmetic retinol; safety substantiation under MoCRA.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 0.25
          },
          "unit": "% (2,500 IU/g)",
          "note": "≤2,500 IU/g to claim wrinkle improvement as a functional cosmetic.",
          "ref": "기능성화장품 심사에 관한 규정 [별표 4]"
        }
      }
    },
    {
      "id": "adenosine",
      "inci": "Adenosine",
      "ko": "아데노신",
      "category": "Active",
      "fn": "Wrinkle / soothing",
      "price": 900,
      "priceNote": "≥98% HPLC",
      "typical": 0.04,
      "claims": {
        "wrinkle": {
          "kr": {
            "min": 0.04,
            "max": 0.04
          }
        }
      },
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 0.04
          },
          "claimOnly": true,
          "note": "0.04% is the listed wrinkle-improvement functional level.",
          "ref": "기능성화장품 심사에 관한 규정 [별표 4]"
        }
      }
    },
    {
      "id": "salicylic-acid",
      "inci": "Salicylic Acid",
      "ko": "살리실릭애씨드",
      "category": "Active",
      "fn": "Exfoliant / anti-acne",
      "price": 12,
      "priceNote": "USP grade",
      "typical": 0.5,
      "claims": {
        "acne": {
          "kr": {
            "min": 0.5,
            "max": 0.5
          },
          "us": {
            "min": 0.5,
            "max": 2
          }
        }
      },
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 2,
            "bodyLotion": 0.5,
            "hairRinseOff": 3
          },
          "unit": "%",
          "note": "2.0% other products; 0.5% body lotion, lip, eye, mascara, roll-on deodorant; 3.0% rinse-off hair. Not for children under 3.",
          "ref": "Annex III #98 (Reg. (EU) 2021/850)"
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 2
          },
          "unit": "%",
          "note": "0.5–2% for acne is an OTC drug monograph use; above 2% is not a cosmetic use.",
          "ref": "21 CFR 333.310"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 0.5,
            "hairRinseOff": 2
          },
          "unit": "%",
          "note": "0.5% for acne-prone skin functional (rinse-off); up to 2% in rinse-off hair products. Not for children under 3 (except shampoo).",
          "ref": "화장품 안전기준 [별표 2]; 기능성화장품 심사 규정 [별표 4]"
        }
      }
    },
    {
      "id": "phenoxyethanol",
      "inci": "Phenoxyethanol",
      "ko": "페녹시에탄올",
      "category": "Preservative",
      "fn": "Preservative",
      "price": 6.5,
      "priceNote": "99%",
      "typical": 0.8,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 1
          },
          "unit": "%",
          "note": "Max 1.0% (Annex V). Not in oral products; keep away from eye area of products for children under 3.",
          "ref": "Annex V #29"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal concentration limit; CIRE safety review recommended.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 1
          },
          "unit": "%",
          "note": "Max 1.0%.",
          "ref": "화장품 안전기준 [별표 2]"
        }
      }
    },
    {
      "id": "bht",
      "inci": "BHT",
      "ko": "BHT",
      "category": "Antioxidant",
      "fn": "Antioxidant",
      "price": 8,
      "priceNote": "Food/cosmetic grade",
      "typical": 0.05,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 0.8,
            "mouthwash": 0.001,
            "toothpaste": 0.1
          },
          "unit": "%",
          "note": "0.8% in other leave-on and rinse-off products; 0.1% toothpaste; 0.001% mouthwash.",
          "ref": "Annex III #325"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal cosmetic limit; GRAS-based use.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No specific limit recorded in this snapshot; typical use 0.02–0.1%. Verify against [별표 2].",
          "ref": "화장품 안전기준 [별표 2]"
        }
      }
    },
    {
      "id": "centella",
      "inci": "Centella Asiatica Extract",
      "ko": "병풀추출물",
      "category": "Botanical",
      "fn": "Soothing / barrier",
      "price": 58,
      "priceNote": "10:1 water extract, 1 kg ≈ 10 kg herb",
      "typical": 3,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction; pesticide/contaminant controls apply.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "sodium-hyaluronate",
      "inci": "Sodium Hyaluronate",
      "ko": "소듐하이알루로네이트",
      "category": "Humectant",
      "fn": "Humectant / film former",
      "price": 950,
      "priceNote": "Cosmetic grade, 0.8–1.5 MDa; low-MW grades higher",
      "typical": 0.1,
      "volatile": true,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "panthenol",
      "inci": "Panthenol",
      "ko": "판테놀",
      "category": "Humectant",
      "fn": "Soothing / humectant",
      "price": 17,
      "priceNote": "D-panthenol 75%",
      "typical": 2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "allantoin",
      "inci": "Allantoin",
      "ko": "알란토인",
      "category": "Soothing",
      "fn": "Soothing / keratolytic",
      "price": 22,
      "priceNote": "99%",
      "typical": 0.3,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "squalane",
      "inci": "Squalane",
      "ko": "스쿠알란",
      "category": "Emollient",
      "fn": "Emollient",
      "price": 42,
      "priceNote": "Olive-derived, cosmetic grade",
      "typical": 5,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "cct",
      "inci": "Caprylic/Capric Triglyceride",
      "ko": "카프릴릭/카프릭트라이글리세라이드",
      "category": "Emollient",
      "fn": "Emollient",
      "price": 6.2,
      "priceNote": "Coconut-derived",
      "typical": 5,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "cetearyl-alcohol",
      "inci": "Cetearyl Alcohol",
      "ko": "세테아릴알코올",
      "category": "Emulsifier",
      "fn": "Fatty alcohol / thickener",
      "price": 3.6,
      "priceNote": "C16/C18 blend",
      "typical": 3,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "dimethicone",
      "inci": "Dimethicone",
      "ko": "다이메티콘",
      "category": "Emollient",
      "fn": "Occlusive / sensory",
      "price": 6,
      "priceNote": "350 cSt",
      "typical": 2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "tocopherol",
      "inci": "Tocopherol",
      "ko": "토코페롤",
      "category": "Antioxidant",
      "fn": "Antioxidant / emollient",
      "price": 38,
      "priceNote": "Mixed tocopherols, non-GMO",
      "typical": 0.2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "zinc-oxide",
      "inci": "Zinc Oxide",
      "ko": "징크옥사이드",
      "category": "UV filter",
      "fn": "Mineral UV filter",
      "price": 7.5,
      "priceNote": "Non-nano, coated",
      "typical": 10,
      "claims": {
        "uv": {
          "kr": {
            "min": 0,
            "max": 25
          },
          "us": {
            "min": 0,
            "max": 25
          },
          "eu": {
            "min": 0,
            "max": 25
          }
        }
      },
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 25
          },
          "unit": "%",
          "note": "Max 25% as UV filter; not in spray applications; nano labelling if engineered nano.",
          "ref": "Annex VI #30"
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 25
          },
          "unit": "%",
          "note": "OTC sunscreen monograph active, up to 25%.",
          "ref": "21 CFR 352.10"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 25
          },
          "unit": "%",
          "note": "Max 25% as a UV-blocking functional ingredient.",
          "ref": "기능성화장품 심사 규정 [별표 4]"
        }
      }
    },
    {
      "id": "titanium-dioxide",
      "inci": "Titanium Dioxide",
      "ko": "티타늄디옥사이드",
      "category": "UV filter",
      "fn": "Mineral UV filter / pigment",
      "price": 6.4,
      "priceNote": "Rutile, coated, non-nano",
      "typical": 5,
      "claims": {
        "uv": {
          "kr": {
            "min": 0,
            "max": 25
          },
          "us": {
            "min": 0,
            "max": 25
          },
          "eu": {
            "min": 0,
            "max": 25
          }
        }
      },
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 25
          },
          "unit": "%",
          "note": "Max 25%; not in powder/spray that may lead to inhalation; nano labelling.",
          "ref": "Annex VI #27"
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 25
          },
          "unit": "%",
          "note": "OTC sunscreen monograph active, up to 25%.",
          "ref": "21 CFR 352.10"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 25
          },
          "unit": "%",
          "note": "Max 25% as a UV-blocking functional ingredient.",
          "ref": "기능성화장품 심사 규정 [별표 4]"
        }
      }
    },
    {
      "id": "omc",
      "inci": "Ethylhexyl Methoxycinnamate",
      "ko": "에칠헥실메톡시신나메이트",
      "category": "UV filter",
      "fn": "Organic UVB filter",
      "price": 21,
      "priceNote": "Octinoxate, cosmetic grade",
      "typical": 7.5,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 10
          },
          "unit": "%",
          "note": "Max 10%.",
          "ref": "Annex VI #12"
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 7.5
          },
          "unit": "%",
          "note": "OTC sunscreen monograph active, up to 7.5%.",
          "ref": "21 CFR 352.10"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 7.5
          },
          "unit": "%",
          "note": "Max 7.5%.",
          "ref": "기능성화장품 심사 규정 [별표 4]"
        }
      }
    },
    {
      "id": "avobenzone",
      "inci": "Butyl Methoxydibenzoylmethane",
      "ko": "뷰틸메톡시다이벤조일메탄",
      "category": "UV filter",
      "fn": "Organic UVA filter",
      "price": 52,
      "priceNote": "Parsol 1789 grade",
      "typical": 3,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 5
          },
          "unit": "%",
          "note": "Max 5%.",
          "ref": "Annex VI #8"
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 3
          },
          "unit": "%",
          "note": "OTC sunscreen monograph active, up to 3%.",
          "ref": "21 CFR 352.10"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 5
          },
          "unit": "%",
          "note": "Max 5%.",
          "ref": "기능성화장품 심사 규정 [별표 4]"
        }
      }
    },
    {
      "id": "alpha-arbutin",
      "inci": "Alpha-Arbutin",
      "ko": "알파-알부틴",
      "category": "Active",
      "fn": "Tone evening",
      "price": 320,
      "priceNote": "≥98%, enzymatic",
      "typical": 1,
      "claims": {
        "whitening": {
          "kr": {
            "min": 2,
            "max": 5
          }
        }
      },
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 2,
            "bodyLotion": 0.5
          },
          "unit": "%",
          "note": "2% in face creams; 0.5% in body lotions.",
          "ref": "Annex III (Reg. (EU) 2024/996)"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal concentration limit; drug claim risk if 'bleaching' is claimed.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 5
          },
          "unit": "%",
          "claimOnly": true,
          "note": "Arbutin 2–5% is the listed whitening functional level; note the EU face-cream cap of 2%.",
          "ref": "기능성화장품 심사 규정 [별표 4]"
        }
      }
    },
    {
      "id": "kojic-acid",
      "inci": "Kojic Acid",
      "ko": "코직애씨드",
      "category": "Active",
      "fn": "Tone evening",
      "price": 85,
      "priceNote": "≥99%",
      "typical": 0.5,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 1
          },
          "unit": "%",
          "note": "Max 1% in face and hand products.",
          "ref": "Annex III (Reg. (EU) 2024/996)"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal concentration limit.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No specific limit in this snapshot; whitening claim still needs functional review. Verify [별표 2].",
          "ref": "—"
        }
      }
    },
    {
      "id": "tranexamic-acid",
      "inci": "Tranexamic Acid",
      "ko": "트라넥사믹애씨드",
      "category": "Active",
      "fn": "Tone evening",
      "price": 110,
      "priceNote": "Cosmetic grade",
      "typical": 2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No Annex restriction; claim substantiation required.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal concentration limit.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "Not a listed 고시 whitening ingredient — a whitening claim needs 심사, not the simplified 보고 route.",
          "ref": "기능성화장품 심사 규정"
        }
      }
    },
    {
      "id": "zinc-pyrithione",
      "inci": "Zinc Pyrithione",
      "ko": "징크피리치온",
      "category": "Active",
      "fn": "Anti-dandruff",
      "price": 28,
      "priceNote": "50% dispersion",
      "typical": 0.5,
      "markets": {
        "eu": {
          "status": "prohibited",
          "limits": null,
          "note": "Prohibited in EU cosmetics since 1 March 2022 (CMR 1B). Reformulate — e.g. piroctone olamine, climbazole.",
          "ref": "Annex II #1670 (Reg. (EU) 2021/1902)"
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 2
          },
          "unit": "%",
          "note": "OTC anti-dandruff drug active, 0.3–2%.",
          "ref": "21 CFR 358.710"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 1,
            "hairRinseOff": 1
          },
          "unit": "%",
          "note": "Max 1.0% in anti-dandruff shampoo.",
          "ref": "화장품 안전기준 [별표 2]"
        }
      },
      "claims": {
        "dandruff": {
          "us": {
            "min": 0.3,
            "max": 2
          },
          "kr": {
            "min": 0,
            "max": 1
          }
        }
      }
    },
    {
      "id": "hydroquinone",
      "inci": "Hydroquinone",
      "ko": "하이드로퀴논",
      "category": "Active",
      "fn": "Bleaching",
      "price": 24,
      "priceNote": "Photo grade",
      "typical": 2,
      "markets": {
        "eu": {
          "status": "prohibited",
          "limits": null,
          "note": "Prohibited in cosmetic products (Annex II).",
          "ref": "Annex II"
        },
        "us": {
          "status": "prohibited",
          "limits": null,
          "note": "Not permitted as a cosmetic ingredient; only as an OTC drug (1.5–2%).",
          "ref": "21 CFR 310.545"
        },
        "kr": {
          "status": "prohibited",
          "limits": null,
          "note": "사용 금지 원료 (배합 금지).",
          "ref": "화장품 안전기준 [별표 1]"
        }
      }
    },
    {
      "id": "mit",
      "inci": "Methylisothiazolinone",
      "ko": "메틸이소티아졸리논",
      "category": "Preservative",
      "fn": "Preservative",
      "price": 16,
      "priceNote": "10% aqueous",
      "typical": 0.001,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "rinseOff": 0.0015,
            "generic": 0
          },
          "unit": "%",
          "note": "Rinse-off only, max 0.0015%; prohibited in leave-on products.",
          "ref": "Annex V #57"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal limit; strong sensitizer — CIRE review.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "rinseOff": 0.0015,
            "generic": 0
          },
          "unit": "%",
          "note": "Rinse-off only, 0.0015%.",
          "ref": "화장품 안전기준 [별표 2]"
        }
      }
    },
    {
      "id": "fragrance",
      "inci": "Parfum",
      "ko": "향료",
      "category": "Fragrance",
      "fn": "Fragrance",
      "price": 32,
      "priceNote": "Fine-fragrance compound, per kg",
      "typical": 0.3,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 100
          },
          "unit": "%",
          "note": "No concentration limit, but 26 declarable allergens must appear on the label above 0.001% (leave-on) / 0.01% (rinse-off).",
          "ref": "Annex III #45 et al."
        },
        "us": {
          "status": "restricted",
          "limits": {
            "generic": 100
          },
          "unit": "%",
          "note": "No limit; MoCRA fragrance-allergen disclosure rulemaking is pending — plan for full disclosure.",
          "ref": "MoCRA § 609"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 100
          },
          "unit": "%",
          "note": "No limit; 26 알레르기 유발성분 표시 의무.",
          "ref": "화장품 사용할 때의 주의사항 및 알레르기 유발성분 표시에 관한 규정"
        }
      }
    },
    {
      "id": "limonene",
      "inci": "Limonene",
      "ko": "리모넨",
      "category": "Fragrance",
      "fn": "Fragrance component",
      "price": 14,
      "priceNote": "d-Limonene, cosmetic",
      "typical": 0.05,
      "allergen": true,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 100
          },
          "unit": "%",
          "note": "Declarable allergen above 0.001% leave-on / 0.01% rinse-off; oxidised limonene is the sensitiser.",
          "ref": "Annex III #88"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No limit; fragrance allergen disclosure pending.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 100
          },
          "unit": "%",
          "note": "알레르기 유발성분 표시 대상.",
          "ref": "알레르기 유발성분 표시 규정"
        }
      }
    },
    {
      "id": "green-tea",
      "inci": "Camellia Sinensis Leaf Extract",
      "ko": "녹차추출물",
      "category": "Botanical",
      "fn": "Antioxidant / soothing",
      "price": 38,
      "priceNote": "50% EGCG-standardised water extract",
      "typical": 2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "aloe",
      "inci": "Aloe Barbadensis Leaf Extract",
      "ko": "알로에베라잎추출물",
      "category": "Botanical",
      "fn": "Soothing / humectant",
      "price": 30,
      "priceNote": "200:1 powder equivalent pricing",
      "typical": 2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction; aloin limits in oral products only.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "carbomer",
      "inci": "Carbomer",
      "ko": "카보머",
      "category": "Thickener",
      "fn": "Gelling agent",
      "price": 26,
      "priceNote": "980 / Ultrez 20 grade",
      "typical": 0.3,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction; residual benzene limits apply to the raw material.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "xanthan",
      "inci": "Xanthan Gum",
      "ko": "잔탄검",
      "category": "Thickener",
      "fn": "Rheology modifier",
      "price": 9,
      "priceNote": "Food/cosmetic grade",
      "typical": 0.2,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "disodium-edta",
      "inci": "Disodium EDTA",
      "ko": "다이소듐이디티에이",
      "category": "Chelator",
      "fn": "Chelating agent",
      "price": 4,
      "priceNote": "99%",
      "typical": 0.05,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "sodium-benzoate",
      "inci": "Sodium Benzoate",
      "ko": "소듐벤조에이트",
      "category": "Preservative",
      "fn": "Preservative",
      "price": 3.2,
      "priceNote": "Food/cosmetic grade",
      "typical": 0.5,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 0.5
          },
          "unit": "% as acid",
          "note": "Max 0.5% as benzoic acid.",
          "ref": "Annex V #1"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal limit.",
          "ref": "—"
        },
        "kr": {
          "status": "restricted",
          "limits": {
            "generic": 0.5
          },
          "unit": "% as acid",
          "note": "Max 0.5% as benzoic acid.",
          "ref": "화장품 안전기준 [별표 2]"
        }
      }
    },
    {
      "id": "potassium-sorbate",
      "inci": "Potassium Sorbate",
      "ko": "소르빈산칼륨",
      "category": "Preservative",
      "fn": "Preservative",
      "price": 6.5,
      "priceNote": "Granular",
      "typical": 0.2,
      "markets": {
        "eu": {
          "status": "restricted",
          "limits": {
            "generic": 0.6
          },
          "unit": "% as acid",
          "note": "Max 0.6% as sorbic acid.",
          "ref": "Annex V #4"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No federal limit.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No specific limit in this snapshot; typical 0.1–0.3%.",
          "ref": "—"
        }
      }
    },
    {
      "id": "coco-betaine",
      "inci": "Cocamidopropyl Betaine",
      "ko": "코코아미도프로필베타인",
      "category": "Surfactant",
      "fn": "Secondary surfactant",
      "price": 4.5,
      "priceNote": "30% active, palm-derived",
      "typical": 12,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    },
    {
      "id": "sci",
      "inci": "Sodium Cocoyl Isethionate",
      "ko": "소듐코코일이세티오네이트",
      "category": "Surfactant",
      "fn": "Primary surfactant",
      "price": 7.0,
      "priceNote": "85% active noodles",
      "typical": 8,
      "markets": {
        "eu": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "us": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        },
        "kr": {
          "status": "allowed",
          "limits": null,
          "note": "No restriction.",
          "ref": "—"
        }
      }
    }
  ],
  "presets": [
    {
      "id": "barrier-cream",
      "name": "Barrier Repair Cream",
      "nameKo": "배리어 리페어 크림",
      "productType": "leaveOnFace",
      "claim": "whitening",
      "market": "kr",
      "fillMl": 50,
      "formula": [
        {
          "id": "water",
          "pct": 60.0
        },
        {
          "id": "glycerin",
          "pct": 8.0
        },
        {
          "id": "butylene-glycol",
          "pct": 5.0
        },
        {
          "id": "squalane",
          "pct": 6.0
        },
        {
          "id": "cct",
          "pct": 5.0
        },
        {
          "id": "cetearyl-alcohol",
          "pct": 3.0
        },
        {
          "id": "dimethicone",
          "pct": 2.0
        },
        {
          "id": "niacinamide",
          "pct": 4.0
        },
        {
          "id": "panthenol",
          "pct": 2.0
        },
        {
          "id": "centella",
          "pct": 3.0
        },
        {
          "id": "allantoin",
          "pct": 0.3
        },
        {
          "id": "tocopherol",
          "pct": 0.2
        },
        {
          "id": "carbomer",
          "pct": 0.3
        },
        {
          "id": "xanthan",
          "pct": 0.2
        },
        {
          "id": "disodium-edta",
          "pct": 0.05
        },
        {
          "id": "phenoxyethanol",
          "pct": 0.8
        },
        {
          "id": "fragrance",
          "pct": 0.15
        }
      ],
      "economics": {
        "unitsPerBatch": 3000,
        "packaging": 0.72,
        "conversion": 0.45,
        "yieldLossPct": 3,
        "freightPerUnit": 0.18,
        "clearancePerUnit": 0.02,
        "sellInPrice": 6.6,
        "targetMarginPct": 55,
        "fixedCosts": 18000
      }
    },
    {
      "id": "retinol-serum",
      "name": "Retinol 0.3 Night Serum",
      "nameKo": "레티놀 0.3 나이트 세럼",
      "productType": "leaveOnFace",
      "claim": "wrinkle",
      "market": "eu",
      "fillMl": 30,
      "formula": [
        {
          "id": "water",
          "pct": 69.2
        },
        {
          "id": "butylene-glycol",
          "pct": 8.0
        },
        {
          "id": "glycerin",
          "pct": 6.0
        },
        {
          "id": "cct",
          "pct": 6.0
        },
        {
          "id": "squalane",
          "pct": 4.0
        },
        {
          "id": "dimethicone",
          "pct": 3.0
        },
        {
          "id": "niacinamide",
          "pct": 2.0
        },
        {
          "id": "sodium-hyaluronate",
          "pct": 0.15
        },
        {
          "id": "retinol",
          "pct": 0.3
        },
        {
          "id": "tocopherol",
          "pct": 0.5
        },
        {
          "id": "phenoxyethanol",
          "pct": 0.8
        },
        {
          "id": "disodium-edta",
          "pct": 0.05
        }
      ],
      "economics": {
        "unitsPerBatch": 2000,
        "packaging": 1.35,
        "conversion": 0.6,
        "yieldLossPct": 3,
        "freightPerUnit": 0.16,
        "clearancePerUnit": 0.02,
        "sellInPrice": 11.5,
        "targetMarginPct": 62,
        "fixedCosts": 24000
      }
    },
    {
      "id": "spf50",
      "name": "Daily UV Shield SPF50+",
      "nameKo": "데일리 UV 실드 SPF50+",
      "productType": "sunscreen",
      "claim": "uv",
      "market": "us",
      "fillMl": 50,
      "formula": [
        {
          "id": "water",
          "pct": 49.85
        },
        {
          "id": "omc",
          "pct": 7.5
        },
        {
          "id": "avobenzone",
          "pct": 3.0
        },
        {
          "id": "zinc-oxide",
          "pct": 12.0
        },
        {
          "id": "titanium-dioxide",
          "pct": 5.0
        },
        {
          "id": "cct",
          "pct": 8.0
        },
        {
          "id": "glycerin",
          "pct": 5.0
        },
        {
          "id": "butylene-glycol",
          "pct": 3.0
        },
        {
          "id": "cetearyl-alcohol",
          "pct": 2.0
        },
        {
          "id": "dimethicone",
          "pct": 3.0
        },
        {
          "id": "carbomer",
          "pct": 0.2
        },
        {
          "id": "xanthan",
          "pct": 0.2
        },
        {
          "id": "tocopherol",
          "pct": 0.2
        },
        {
          "id": "phenoxyethanol",
          "pct": 1.0
        },
        {
          "id": "disodium-edta",
          "pct": 0.05
        }
      ],
      "economics": {
        "unitsPerBatch": 4000,
        "packaging": 0.85,
        "conversion": 0.5,
        "yieldLossPct": 3,
        "freightPerUnit": 0.2,
        "clearancePerUnit": 0.02,
        "sellInPrice": 7.8,
        "targetMarginPct": 50,
        "fixedCosts": 30000
      }
    },
    {
      "id": "sa-cleanser",
      "name": "Salicylic Clear Cleanser",
      "nameKo": "살리실릭 클리어 클렌저",
      "productType": "rinseOff",
      "claim": "acne",
      "market": "kr",
      "fillMl": 150,
      "formula": [
        {
          "id": "water",
          "pct": 58.35
        },
        {
          "id": "glycerin",
          "pct": 5.0
        },
        {
          "id": "butylene-glycol",
          "pct": 3.0
        },
        {
          "id": "cct",
          "pct": 1.0
        },
        {
          "id": "salicylic-acid",
          "pct": 0.5
        },
        {
          "id": "centella",
          "pct": 2.0
        },
        {
          "id": "panthenol",
          "pct": 1.0
        },
        {
          "id": "allantoin",
          "pct": 0.2
        },
        {
          "id": "xanthan",
          "pct": 0.4
        },
        {
          "id": "disodium-edta",
          "pct": 0.05
        },
        {
          "id": "sodium-benzoate",
          "pct": 0.4
        },
        {
          "id": "fragrance",
          "pct": 0.1
        },
        {
          "id": "coco-betaine",
          "pct": 20
        },
        {
          "id": "sci",
          "pct": 8
        }
      ],
      "economics": {
        "unitsPerBatch": 3000,
        "packaging": 0.55,
        "conversion": 0.35,
        "yieldLossPct": 2,
        "freightPerUnit": 0.22,
        "clearancePerUnit": 0.02,
        "sellInPrice": 4.6,
        "targetMarginPct": 45,
        "fixedCosts": 12000
      }
    },
    {
      "id": "whitening-ampoule",
      "name": "Glow Tone Ampoule",
      "nameKo": "글로우 톤 앰플",
      "productType": "leaveOnFace",
      "claim": "whitening",
      "market": "kr",
      "fillMl": 30,
      "formula": [
        {
          "id": "water",
          "pct": 74.81
        },
        {
          "id": "butylene-glycol",
          "pct": 10.0
        },
        {
          "id": "glycerin",
          "pct": 5.0
        },
        {
          "id": "niacinamide",
          "pct": 5.0
        },
        {
          "id": "alpha-arbutin",
          "pct": 2.0
        },
        {
          "id": "tranexamic-acid",
          "pct": 2.0
        },
        {
          "id": "sodium-hyaluronate",
          "pct": 0.1
        },
        {
          "id": "adenosine",
          "pct": 0.04
        },
        {
          "id": "allantoin",
          "pct": 0.2
        },
        {
          "id": "phenoxyethanol",
          "pct": 0.8
        },
        {
          "id": "disodium-edta",
          "pct": 0.05
        }
      ],
      "economics": {
        "unitsPerBatch": 2500,
        "packaging": 1.1,
        "conversion": 0.55,
        "yieldLossPct": 3,
        "freightPerUnit": 0.15,
        "clearancePerUnit": 0.02,
        "sellInPrice": 9.9,
        "targetMarginPct": 60,
        "fixedCosts": 26000
      }
    },
    {
      "id": "zpt-shampoo",
      "name": "Anti-Dandruff Shampoo (ZPT)",
      "nameKo": "안티댄드러프 샴푸 (ZPT)",
      "productType": "hairRinseOff",
      "claim": "dandruff",
      "market": "eu",
      "fillMl": 400,
      "formula": [
        {
          "id": "water",
          "pct": 71.85
        },
        {
          "id": "glycerin",
          "pct": 3.0
        },
        {
          "id": "cct",
          "pct": 1.0
        },
        {
          "id": "cetearyl-alcohol",
          "pct": 1.0
        },
        {
          "id": "zinc-pyrithione",
          "pct": 1.0
        },
        {
          "id": "panthenol",
          "pct": 0.5
        },
        {
          "id": "carbomer",
          "pct": 0.4
        },
        {
          "id": "xanthan",
          "pct": 0.3
        },
        {
          "id": "disodium-edta",
          "pct": 0.05
        },
        {
          "id": "sodium-benzoate",
          "pct": 0.4
        },
        {
          "id": "fragrance",
          "pct": 0.5
        },
        {
          "id": "coco-betaine",
          "pct": 14
        },
        {
          "id": "sci",
          "pct": 6
        }
      ],
      "economics": {
        "unitsPerBatch": 3500,
        "packaging": 0.62,
        "conversion": 0.3,
        "yieldLossPct": 2,
        "freightPerUnit": 0.3,
        "clearancePerUnit": 0.02,
        "sellInPrice": 5.5,
        "targetMarginPct": 45,
        "fixedCosts": 15000
      }
    }
  ]
};
