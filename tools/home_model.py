import os as _os
REPO=_os.environ.get('HAPPY_REPO','.')   # клон happyamurio; каталоги читаются из ветки meal-libraries
OUT=_os.environ.get('HAPPY_OUT','out')   # куда писать собранные файлы
_os.makedirs(OUT,exist_ok=True)
import sys; sys.path.insert(0,_os.path.dirname(_os.path.abspath(__file__)))
from blslib import *
def dough(kind):
    if kind=='f': return comp([('C214200',605),('S111000',39),('Q400000',20),('R111000',10),('R459000',19),('N110000',332)],1000)
    return comp([('C214200',633),('S111000',44),('Q400000',19),('R111000',10),('R459000',19),('N110000',300)],1000)
def fillings(variant):
    kap_m = 100 if variant['kap_marg']=='new' else 50
    kar_o = 130 if variant['kar_onion']=='new' else 65
    kap_parts=[('G342152',variant.get('kap_cab',900)),('Q400000',kap_m),('G480152',100),('G250100',10),('R111000',10),('R258100',0.2)]
    kar_parts=[('K110132',variant.get('kar_pot',880)),('G480152',kar_o),('Q320000',40),('R111000',10)]
    kap=comp(kap_parts,1000); kar=comp(kar_parts,1000)
    pech=comp([('V531182',830),('G480152',100),('Q320000',50),('R111000',10),('R258100',0.5)],1000)
    kp=combine([(kar,500),(pech,500)])
    return kap,kar,pech,kp
def baked(f):
    return combine_y([(dough('b'),58),(comp([('C214200',100)],100),1.74),(f,25),(comp([('E111100',100)],100),1.5),(comp([('Q400000',100)],100),0.25)],75)
def fried(f):
    return combine_y([(dough('f'),51),(f,25),(comp([('Q320000',100)],100),4.5)],75)
def pies(variant):
    kap,kar,pech,kp=fillings(variant)
    return {'ZRU11':baked(kap),'ZRU12':fried(kap),'ZRU13':baked(kar),'ZRU14':fried(kar),'ZRU15':baked(pech),'ZRU16':fried(pech),'ZRU17':baked(kp),'ZRU18':fried(kp)}
