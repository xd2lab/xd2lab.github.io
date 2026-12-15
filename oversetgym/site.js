(() => {
  const $ = id => document.getElementById(id)
  const repo = 'https://github.com/SichengHe/OversetGym-Mesh'
  const files = repo + '/releases/download/assets-v1/'
  const original = $('og-info').innerHTML
  const card = $('og-run-caption')
  const fan = {
    title: 'JetFoil 04F mesh', frame: 'jetfoil.html', html: original,
    file:'JetFoil-04F-LT_nac.zip', link:'04F grid and cuts · 208 MB',
    recipe:'jetfoil_04f', run:$('og-run-title').textContent,
    hint:card.innerHTML, cmd:$('og-code').textContent
  }
  const cases = {
    jetfoil:fan,
    solution:{
      ...fan, title:'JetFoil 04F wall fields', frame:'jetfoil.html?mode=solution&field=cp&v=3',
      html:'<h2>Wall fields in a crosswind</h2>'+
        '<p>Choose <strong>Play</strong> to follow the pressure coefficient (C<sub>p</sub>) through 16 recorded steps, or drag the slider. Orbit the fan and click a blade to read its value. The colour scale saturates at ±120. Probe readings keep the full range.</p>'+
        '<p>ADflow · 12.4 m/s crosswind · 10,478 rpm. The rotor advances 0.5° every 7.95 µs. Wall pressure relative to 101.325 kPa and the skin friction coefficient magnitude are available at step 489.</p>'+
        '<p><a href="'+repo+'/blob/main/VERIFICATION.md#jetfoil-04f-wall-fields">How the fields were mapped →</a></p>',
      run:'Inspect the surface data',
      hint:'Step 489 loads 3.34 MB. The remaining pressure coefficient frames load on demand (3.94 MB). Rebuilding the sequence requires the original ADflow wall files.',
      detail:repo+'/blob/main/tools/jetfoil_04f_surface.py',
      cmd:'python3 tools/jetfoil_04f_surface.py \\\n  ta_LT_nac_rec09_000_surf_Timestep0009.cgns \\\n  --out wall-0489.bin --joins wall-0489-joins.bin\npython3 tools/jetfoil_04f_passage.py .'
    },
    gust:{
      title:'Tandem wings in a gust', frame:'cases.html?case=gust',
      html:'<h2>Two wings in a gust</h2><p>Scrub through a prescribed gust or switch between rigid motion and bending. With 0.9 m of separation and a gust speed of 15 m/s, the second wing encounters the gust 60 ms later. The downloadable grid captures cycle phase 0.25.</p>',
      file:'media--samples--gust-reference.cgns.gz',link:'Wing mesh · 644 kB',recipe:'gust',
      run:'Rebuild five snapshots',hint:'Change the spacing or twist in the recipe, then run these commands with MACH. Each frame contains seven blocks and 39,232 cells, including four wingtip blocks.',
      cmd:'./mesh build recipes/gust.json --out flight --check\n./mesh check-cfd flight/run'
    },
    cylinder:{
      title:'Cylinder with and without overlap', frame:'cases.html?case=cylinder',
      html:'<h2>Same wall, two grid layouts</h2><p>Switch between a single O-grid and a narrow collar overlapping a Cartesian background. Both keep the same wall nodes. The two grids have 7,680 and 20,224 cells, respectively.</p><p><a href="'+files+'media--samples--cylinder-reference.cgns.gz">Download the single O-grid · 139 kB →</a></p>',
      file:'media--samples--overlap-reference.cgns.gz',link:'Overset mesh · 137 kB',recipe:'overlap',
      run:'Compare the two meshes',hint:'Run both recipes in a MACH environment and compare the output folders. These commands generate the grid placements. The solver still needs to assemble overset connectivity.',
      cmd:'./mesh build recipes/cylinder.json --out single --check\n./mesh build recipes/overlap.json --out overlap --check'
    }
  }
  const viewer=$('og-viewer'), loading=$('og-loading'), fallback=$('og-static')
  const links=[...document.querySelectorAll('.og-tabs a')]
  const expand=document.querySelector('.og-expand')
  const movie=$('og-movie'), watch=$('og-watch'), back=$('og-return')
  let current
  function render(){
    const hash=location.hash.slice(1)
    const video=hash==='video'
    const key=video||Object.hasOwn(cases,hash)?hash:'jetfoil'
    links.forEach(link=>{
      if(link.hash==='#'+key)link.setAttribute('aria-current','true')
      else link.removeAttribute('aria-current')
    })
    const active=document.activeElement
    watch.hidden=key!=='jetfoil' && key!=='solution'
    expand.hidden=$('og-case').hidden=viewer.parentElement.hidden=document.querySelector('.og-run').hidden=video
    movie.hidden=$('og-film').hidden=back.hidden=!video
    if(video){
      back.href=current==='jetfoil'?'#jetfoil':'#solution'
      if(!movie.src){
        movie.poster='jetfoil-cp.jpg'
        movie.src=$('og-mp4').href
      }
      if(active===watch)back.focus({preventScroll:true})
      if(active===watch || !matchMedia('(prefers-reduced-motion: reduce)').matches){
        movie.play().catch(()=>{}) // Native controls remain available if autoplay is blocked.
      }
      return
    }
    movie.pause()
    if(active===back)watch.focus({preventScroll:true})
    // Keep the camera, layer settings and probe when returning from the video.
    if(current===key)return
    current=key
    const next=cases[key]
    expand.href=next.frame
    $('og-info').innerHTML=next.html
    $('og-mesh').href=files+next.file
    $('og-mesh').querySelector('span').textContent=next.link
    $('og-recipe').href=next.detail||repo+'/blob/main/recipes/'+next.recipe+'.json'
    $('og-recipe').textContent=next.detail?'View the field exporter →':'View the JSON recipe →'
    $('og-run-title').textContent=next.run
    $('og-run-caption').innerHTML=next.hint
    $('og-code').textContent=next.cmd
    viewer.title=next.title
    viewer.hidden=fallback.hidden=true
    loading.hidden=false
    viewer.onload=()=>{
      if(current!==key)return
      loading.hidden=true
      viewer.hidden=false
      const doc=viewer.contentDocument
      const state=doc && doc.getElementById('load')
      if(!state || state.hidden)return
      function check() {
        if(current!==key || viewer.contentDocument!==doc)return
        if(state.hidden || !state.textContent.includes('Reading')){
          if(!state.hidden) {
            viewer.hidden=true
            fallback.hidden=false
          }
          observer.disconnect()
        }
      }
      const observer=new MutationObserver(check)
      observer.observe(state,{attributes:true,childList:true})
      check()
    }
    viewer.hidden=false
    viewer.style.visibility='hidden'
    viewer.addEventListener('load',()=>{viewer.style.visibility='visible'},{once:true})
    viewer.contentWindow.location.replace(new URL(next.frame, document.baseURI).href)
  }
  window.addEventListener('hashchange',render)
  document.querySelectorAll('#og-info,[data-jump]').forEach(el=>el.addEventListener('click',event=>{
    if(event.target.closest('a[href^="#"]'))$('explorer').scrollIntoView({block:'start'})
  }))
  $('og-copy').addEventListener('click',async event=>{
    const button=event.currentTarget
    try{
      await navigator.clipboard.writeText($('og-code').textContent)
      button.textContent='Copied'
    }catch{
      const range=document.createRange()
      range.selectNodeContents($('og-code'))
      const selection=getSelection()
      selection.removeAllRanges();selection.addRange(range)
      button.textContent='Selected'
    }
    setTimeout(()=>button.textContent='Copy',1600)
  })
  render()
})()
