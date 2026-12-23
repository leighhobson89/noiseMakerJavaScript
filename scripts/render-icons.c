#include <CoreFoundation/CoreFoundation.h>
#include <CoreGraphics/CoreGraphics.h>
#include <ImageIO/ImageIO.h>
#include <stdio.h>
#include <stdlib.h>
#include <string.h>
static CGImageRef image;
static const char *out;
static void render(const char *name, int size, int art) {
    CGColorSpaceRef space = CGColorSpaceCreateWithName(kCGColorSpaceSRGB);
    CGContextRef ctx = CGBitmapContextCreate(NULL,size,size,8,size*4,space,kCGImageAlphaPremultipliedLast);
    if (!ctx) exit(2);
    CGContextSetInterpolationQuality(ctx,kCGInterpolationHigh);
    CGFloat inset = (size-art)/2.0;
    CGContextDrawImage(ctx,CGRectMake(inset,inset,art,art),image);
    CGImageRef result = CGBitmapContextCreateImage(ctx);
    char path[4096]; snprintf(path,sizeof(path),"%s/%s",out,name);
    CFURLRef url = CFURLCreateFromFileSystemRepresentation(NULL,(const UInt8 *)path,strlen(path),false);
    CGImageDestinationRef dest = CGImageDestinationCreateWithURL(url,CFSTR("public.png"),1,NULL);
    CGImageDestinationAddImage(dest,result,NULL);
    if (!CGImageDestinationFinalize(dest)) exit(3);
    CFRelease(dest); CFRelease(url); CGImageRelease(result); CGContextRelease(ctx); CGColorSpaceRelease(space);
}
int main(int argc,char **argv) {
    if(argc!=3) return 1;
    out=argv[2];
    CFURLRef url=CFURLCreateFromFileSystemRepresentation(NULL,(const UInt8 *)argv[1],strlen(argv[1]),false);
    CGImageSourceRef src=CGImageSourceCreateWithURL(url,NULL);
    image=CGImageSourceCreateImageAtIndex(src,0,NULL);
    if(!image) return 2;
    int sizes[]={32,48,64,72,96,144,192};
    for(int i=0;i<7;i++){char name[64]; snprintf(name,sizeof(name),"icon-%d.png",sizes[i]); render(name,sizes[i],sizes[i]);}
    render("adaptive-foreground.png",432,296);
    CGImageRelease(image); CFRelease(src); CFRelease(url); return 0;
}
