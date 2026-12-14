"""Export database/content/daily_challenges.json to a review spreadsheet.
Usage: python3 -I scripts/challenges/build_review_xlsx.py out.xlsx  (needs openpyxl)
"""
import json, re, pathlib, sys
root = pathlib.Path(__file__).resolve().parents[2]
from openpyxl import Workbook
from openpyxl.styles import Font, PatternFill, Alignment, Border, Side
from openpyxl.worksheet.datavalidation import DataValidation
from openpyxl.utils import get_column_letter
D=json.loads((root/'database/content/daily_challenges.json').read_text(encoding='utf-8')); R=D['rows']
F='Arial'; H=Font(name=F,bold=True,color='FFFFFF'); HF=PatternFill('solid',fgColor='2F5D50')
Y=PatternFill('solid',fgColor='FFF2CC'); G=PatternFill('solid',fgColor='FCE4D6')
base=Font(name=F); wrap=Alignment(wrap_text=True,vertical='top')
wb=Workbook()
# README
ws=wb.active; ws.title='اقرأني'; ws.sheet_view.rightToLeft=True
lines=[("مكتبة التحديات اليومية — مسودة للمراجعة (14 ديسمبر 2026)",True),
("300 تحدٍّ في 12 مجالًا (25 لكل مجال)، بالعربية والإنجليزية. كل المحتوى Draft ولن يُنشر قبل مراجعتك.",False),
("",False),("طريقة المراجعة",True),
("1) في ورقة «التحديات»، العمودان الأصفران في آخر الجدول لك: «قرار المراجعة» (اعتماد / تعديل / حذف) و«ملاحظات المراجِع».",False),
("2) يمكنك تعديل أي نص مباشرة في خانته؛ سأعتمد النسخة المعدّلة في الـSeed SQL.",False),
("3) الصفوف ذات «يحتاج مراجعة شرعية = نعم» ملوّنة بالبرتقالي الفاتح: فيها مضمون شرعي (سنة، دعاء، زكاة، أحكام) ويُفضّل أن يراجعها مختص قبل النشر.",False),
("",False),("ما هو تخمين مني (يحتاج تأكيدك)",True),
("• أسماء المجالات الـ12 وتقسيمها: لم أجد في ملفات التسليم قائمة رسمية بالمجالات، فاقترحتها بناءً على رؤية المنتج.",False),
("• ربط كل تحدٍّ بالـPillar/Module/Lesson: مقترح مني. المنهج الحالي فيه ركيزة واحدة فقط (P01) و24 درسًا، لذلك رُبط 151 تحدٍّ فقط؛ الباقي بلا درس مناسب حتى الآن ويُربط حين تُضاف ركائز جديدة.",False),
("• الهدف والصعوبة والمدة والوسوم: تقديرات تحريرية مني.",False),
("",False),("قواعد التزمت بها",True),
("• لا أحاديث أو آيات منقولة بنصها داخل التحديات، حتى لا يُنشر نص غير مُخرّج؛ التحديات تطلب الرجوع لمصدر موثوق.",False),
("• لا تحديات فيها خطر صحي (صيام، رياضة شديدة) أو إحراج أو ضغط مالي؛ التمارين «حسب قدرتك».",False),
("• لا عقوبة على التخطي ولا سلاسل Streaks؛ 5 نقاط للإنجاز تُحتسب مرة واحدة في اليوم.",False),
("• لكل تحدٍّ صيغتان بالعربي: عامة (تظهر للذكر أو لو النوع غير محدد) ومؤنثة (تظهر لو النوع في الملف الشخصي «أنثى»). الصيغة المؤنثة مولّدة آليًا ثم مراجعة؛ راجعيها كمان.",False),
("• التحديات لا تكرر الصلوات المفروضة والأذكار التي يحسبها ويدجت الصلاة، حتى لا تُحتسب نقاط مرتين لنفس العبادة.",False),
("",False),("أعمدة ورقة التحديات",True),
("الكود: معرّف ثابت DC-<المجال>-<رقم>  •  الهدف  •  الصعوبة 1-3  •  المدة بالدقائق  •  الوسوم  •  سؤال التأمل بعد الإنجاز  •  الركيزة/الوحدة/الدرس.",False)]
for i,(t,b) in enumerate(lines,1):
    c=ws.cell(i,1,t); c.font=Font(name=F,bold=b,size=14 if i==1 else 11); c.alignment=Alignment(wrap_text=True,vertical='top')
ws.column_dimensions['A'].width=120
# Challenges
ws=wb.create_sheet('التحديات'); ws.sheet_view.rightToLeft=True
cols=[("الكود","code",14),("المجال","domain_ar",20),("Domain","domain_en",22),("العنوان (عام)","title_ar",24),("العنوان (مؤنث)","title_ar_f",24),("Title","title_en",26),
("التحدي (عربي - عام)","instructions_ar",50),("التحدي (عربي - مؤنث)","instructions_ar_f",50),("Challenge (EN)","instructions_en",50),("الهدف","goal_ar",14),("Goal","goal_en",14),
("الصعوبة (1-3)","difficulty",10),("مستوى الصعوبة","difficulty_ar",12),("المدة (دقيقة)","duration_minutes",10),("الوسوم Tags","tags",22),
("سؤال التأمل (عام)","reflection_ar",40),("سؤال التأمل (مؤنث)","reflection_ar_f",40),("Reflection question","reflection_en",40),("Pillar","pillar",8),("Module","module",10),
("Lesson","lesson",13),("عنوان الدرس","lesson_title_ar",24),("حالة الربط","link",16),("يحتاج مراجعة شرعية","isl",12),
("قرار المراجعة","rev",14),("ملاحظات المراجِع","notes",30)]
for j,(h,_,w) in enumerate(cols,1):
    c=ws.cell(1,j,h); c.font=H; c.fill=HF; c.alignment=Alignment(wrap_text=True,vertical='center',horizontal='center')
    ws.column_dimensions[get_column_letter(j)].width=w
ws.cell(1,len(cols)-1).fill=PatternFill('solid',fgColor='BF9000'); ws.cell(1,len(cols)).fill=PatternFill('solid',fgColor='BF9000')
for i,r in enumerate(R,2):
    for j,(_,k,_) in enumerate(cols,1):
        if k=='tags': v=', '.join(r['tags'])
        elif k=='link': v='مقترح (تخمين)' if r['lesson'] else 'لا يوجد درس مناسب بعد'
        elif k=='isl': v='نعم' if r['needs_islamic_review'] else 'لا'
        elif k in('rev','notes'): v=None
        else: v=r[k]
        c=ws.cell(i,j,v); c.font=base; c.alignment=wrap
        if k in('rev','notes'): c.fill=Y
        elif r['needs_islamic_review'] and k=='isl': c.fill=G
ws.freeze_panes='D2'; ws.auto_filter.ref=f"A1:{get_column_letter(len(cols))}{len(R)+1}"
dv=DataValidation(type='list',formula1='"اعتماد,تعديل,حذف"',allow_blank=True); ws.add_data_validation(dv)
dv.add(f"{get_column_letter(len(cols)-1)}2:{get_column_letter(len(cols)-1)}{len(R)+1}")
N=len(R)+1
COL={k:get_column_letter(j) for j,(_,k,_) in enumerate(cols,1)}
J_,R_,U_,V_=COL['difficulty'],COL['lesson'],COL['isl'],COL['rev']
# Domains summary
ws2=wb.create_sheet('المجالات'); ws2.sheet_view.rightToLeft=True
hd=["كود المجال","المجال","Domain","عدد التحديات","سهل","متوسط","يحتاج جهدًا","مرتبط بدرس","يحتاج مراجعة شرعية","تمت مراجعته"]
for j,h in enumerate(hd,1):
    c=ws2.cell(1,j,h); c.font=H; c.fill=HF; ws2.column_dimensions[get_column_letter(j)].width=18
ws2.column_dimensions['B'].width=28; ws2.column_dimensions['C'].width=32
T="'التحديات'!"
for i,(code,ar,en) in enumerate(D['domains'],2):
    vals=[code,ar,en,f'=COUNTIF({T}$B$2:$B${N},B{i})',
      f'=COUNTIFS({T}$B$2:$B${N},B{i},{T}${J_}$2:${J_}${N},1)',f'=COUNTIFS({T}$B$2:$B${N},B{i},{T}${J_}$2:${J_}${N},2)',f'=COUNTIFS({T}$B$2:$B${N},B{i},{T}${J_}$2:${J_}${N},3)',
      f'=COUNTIFS({T}$B$2:$B${N},B{i},{T}${R_}$2:${R_}${N},"P01*")',f'=COUNTIFS({T}$B$2:$B${N},B{i},{T}${U_}$2:${U_}${N},"نعم")',
      f'=COUNTIFS({T}$B$2:$B${N},B{i},{T}${V_}$2:${V_}${N},"<>")']
    for j,v in enumerate(vals,1): ws2.cell(i,j,v).font=base
t=len(D['domains'])+2
ws2.cell(t,2,'الإجمالي').font=Font(name=F,bold=True)
for j in range(4,11):
    L=get_column_letter(j); c=ws2.cell(t,j,f'=SUM({L}2:{L}{t-1})'); c.font=Font(name=F,bold=True)
# Curriculum
ws3=wb.create_sheet('ربط المنهج'); ws3.sheet_view.rightToLeft=True
for j,h in enumerate(["Lesson","عنوان الدرس","Lesson title","Module","عدد التحديات المرتبطة"],1):
    c=ws3.cell(1,j,h); c.font=H; c.fill=HF; ws3.column_dimensions[get_column_letter(j)].width=[14,40,44,12,20][j-1]
ls=sorted({(r['lesson'],r['lesson_title_ar'],r['lesson_title_en']) for r in R if r['lesson']})
seed=(root/'database/migrations/002_seed_p01_curriculum.sql').read_text(encoding='utf-8')
allL=sorted((m[0],json.loads(m[1])) for m in re.findall(r"\('P01-M0\d','(P01-M0\d-L0\d)','[^']*','(\{[^']*\})'",seed))
for i,(code,t) in enumerate(allL,2):
    for j,v in enumerate([code,t['ar'],t['en'],code[:7],f'=COUNTIF({T}${R_}$2:${R_}${N},A{i})'],1): ws3.cell(i,j,v).font=base
wb.save(sys.argv[1] if len(sys.argv)>1 else 'daily_challenges_review.xlsx')
