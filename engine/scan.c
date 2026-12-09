#include <stdint.h>
#define BASE 65536u
#define CAP 4096u
__attribute__((export_name("marker"))) int marker(uint32_t p,uint32_t n){
 if(p!=BASE || n<7 || n>CAP) return 0;
 const unsigned char *s=(const unsigned char *)(uintptr_t)p;
 if(s[0]!='~'||s[1]!='~'||s[3]!='8'||s[4]!='{'||s[n-1]!='}')return 0;
 return s[2]=='R'?1:s[2]=='D'?2:0;
}
