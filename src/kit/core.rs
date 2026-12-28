#![no_std]
#[panic_handler]
fn panic(_: &core::panic::PanicInfo) -> ! { core::arch::wasm32::unreachable() }

#[no_mangle]
pub extern "C" fn gcd(mut a:u32, mut b:u32)->u32 {
    while b != 0 { (a,b)=(b,a%b); }
    a
}

#[no_mangle]
pub extern "C" fn prime(n:u32)->bool {
    if n < 2 { return false; }
    let mut i=2;
    while i<=n/i {
        if n%i==0 {return false;}
        i+=1;
    }
    true
}

// A bounded scratch buffer avoids growing WebAssembly memory for large photos.
static mut BUFFER: [u8; 65536]=[0;65536];
#[no_mangle]
pub extern "C" fn buffer()->*mut u8 { core::ptr::addr_of_mut!(BUFFER).cast() }
#[no_mangle]
pub extern "C" fn filter(size:usize,mode:u32,amount:u32){
    let data=unsafe{core::slice::from_raw_parts_mut(buffer(),size.min(65536))};
    for p in data.chunks_exact_mut(4) {
        let l=(299*p[0] as u32+587*p[1] as u32+114*p[2] as u32+500)/1000;
        let green=p[1] as i32-p[0].max(p[2]) as i32;
        match mode {
            26=>p[..3].fill(l as u8),
            28=>for c in &mut p[..3]{*c=255-*c},
            30=>{let steps=amount.clamp(2,256)-1;for c in &mut p[..3]{*c=(((*c as u32*steps+127)/255*255+steps/2)/steps) as u8}},
            31=>p[..3].fill(if l>=amount{255}else{0}),
            44=>for c in &mut p[..3]{if *c as u32>=amount{*c=255-*c}},
            78=>if p[..3].iter().all(|&c|c as u32>=amount){p[3]=0},
            79=>{p[3]=(p[3] as u32*(255-l)/255) as u8;p[..3].fill(0)},
            80=>if green>amount as i32{p[3]=0},
            _=>{}
        }
    }
}
