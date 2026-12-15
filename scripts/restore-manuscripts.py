"""Convert the supplied papers' matching public source archives to editable Markdown.

Pandoc is used only at authoring time. Production still uses Markdown-it,
KaTeX and Chromium. No PDF page image or positioned text is used as the body.
Run with the bundled Python (pypdfium2), --pandoc and --sources directories.
"""
import argparse
import collections
import hashlib
import json
import re
import subprocess
from pathlib import Path

import pypdfium2 as pdfium


def group_at(source, pos):
    while pos < len(source) and source[pos].isspace(): pos += 1
    if pos >= len(source) or source[pos] != '{': raise ValueError('Expected TeX group')
    start, depth = pos+1, 1
    pos += 1
    while depth:
        if source[pos] == '{' and source[pos-1] != '\\': depth += 1
        if source[pos] == '}' and source[pos-1] != '\\': depth -= 1
        pos += 1
    return source[start:pos-1], pos


def clean_source(source):
    source = re.sub(r'(?m)(?<!\\)%.*$', '', source)
    source = source.replace(r'\ding{51}',r'$\checkmark$').replace(r'\ding{55}',r'$\times$')
    source = re.sub(r'\\begin\{wrap(figure|table)\}(?:\[[^\]]*\])?\{[^}]*\}\{[^}]*\}', r'\\begin{\1}', source)
    source = re.sub(r'\\end\{wrap(figure|table)\}', r'\\end{\1}', source)
    for cmd, count in [('resizebox',3),('scalebox',2)]:
        pattern = re.compile(r'\\'+cmd+r'\*?')
        while match := pattern.search(source):
            pos = match.end()
            groups = []
            try:
                for _ in range(count):
                    value,pos=group_at(source,pos);groups.append(value)
            except ValueError: break
            source=source[:match.start()]+groups[-1]+source[pos:]
    source = re.sub(r'\\def\\Thickhline\{\\noalign\{\\hrule height1pt\}\}', '', source)
    source = source.replace(r'\Thickhline',r'\hline')
    # A tabular used inside a cell is only a stacked label, not another data
    # table. Flatten these labels before Pandoc parses the outer native table.
    while True:
        stack=[];nested=None
        for match in re.finditer(r'\\(begin|end)\{tabular\}',source):
            if match[1]=='begin':stack.append(match)
            else:
                start=stack.pop()
                if stack:nested=(start,match);break
        if not nested:break
        start,end=nested;pos=start.end()
        if source[pos:pos+1]=='[':pos=source.index(']',pos)+1
        _,pos=group_at(source,pos)
        label=source[pos:end.start()].replace('\\\\',' / ').replace('&',' · ')
        source=source[:start.start()]+label+source[end.end():]
    # Expand the unusually wide quantitative table's TeX spans to ordinary
    # cells; this avoids Pandoc treating the entire table as an opaque Div.
    match=re.search(r'\\begin\{tabular\}\{lcccccccccccccccccc\}',source)
    if match:
        end=source.index(r'\end{tabular}',match.end())
        body=source[match.end():end]
        body=re.sub(r'\\(?:hline|toprule|midrule|bottomrule)', '', body)
        body=re.sub(r'\\renewcommand\{\\arraystretch\}\{[^}]*\}', '', body)
        rows=[];cells=[];start=0;depth=0;i=0
        while i<len(body):
            char=body[i]
            if char=='{' and (i==0 or body[i-1]!='\\'):depth+=1
            elif char=='}' and (i==0 or body[i-1]!='\\'):depth-=1
            if depth==0 and (char=='&' or body[i:i+2]=='\\\\'):
                cells.append(body[start:i].strip())
                if char!='&':rows.append(cells);cells=[];i+=1
                start=i+1
            i+=1
        if body[start:].strip():cells.append(body[start:].strip())
        if cells:rows.append(cells)
        normalized=[]
        for row in rows:
            expanded=[]
            for cell in row:
                m=re.match(r'\\multicolumn\s*',cell)
                if m:
                    count,pos=group_at(cell,m.end());_,pos=group_at(cell,pos);text,pos=group_at(cell,pos)
                    expanded += [text]+['']*(int(count)-1)
                else:expanded.append(cell)
            if len(expanded)!=19:raise ValueError('Wide table row has '+str(len(expanded))+' cells')
            normalized.append(' & '.join(expanded)+r' \\')
        source=source[:match.end()]+'\n'+ '\n'.join(normalized)+'\n'+source[end:]
    return source


def digest(file):
    return hashlib.sha256(file.read_bytes()).hexdigest()


class Manuscript:
    def __init__(self, name, root, pandoc, output):
        self.name, self.root, self.pandoc, self.output = name, root, pandoc, output
        self.assets = []
        self.labels = {}
        self.notes = []
        self.figures = self.tables = 0
        self.section = self.subsection = 0
        self.appendix = False
        self.figure_depth = 0
        self.wide_files = set()
        self.citations = {}
        self.references = []
        self.bibliography()

    def parse(self, source):
        return json.loads(subprocess.check_output([str(self.pandoc), '-f', 'latex', '-t', 'json'], input=source.encode(), cwd=self.root, stderr=subprocess.DEVNULL))

    def bibliography(self):
        file = next(self.root.glob('*.bbl'))
        content = file.read_text()
        entries = re.split(r'\\bibitem(?:\[([^\]]+)\])?\{([^}]+)\}', content)[1:]
        for index in range(0, len(entries), 3):
            author, key, text = entries[index:index+3]
            ordinal = index // 3 + 1
            label = str(ordinal)
            if self.name == 'rdt' and author:
                m = re.match(r'(.+?)\(([^)]+)\)', author)
                if m:
                    label = m[1].replace('~', ' ') + ', ' + m[2].replace('\\natexlab', '')
                    label = re.sub(r'[{}]', '', label)
            self.citations[key] = label
            text = text.split(r'\end{thebibliography}')[0].replace(r'\newblock', ' ')
            parsed = self.parse(r'\begin{document}' + text + r'\end{document}')
            self.references.append((ordinal, self.blocks(parsed['blocks'])))

    def image(self, file):
        path = self.root / file
        name = self.name + '-original-' + path.stem.lower().replace('_', '-') + '.jpg'
        target = self.output / 'figures' / name
        if not target.exists():
            if path.suffix.lower() == '.pdf':
                with pdfium.PdfDocument(path) as doc:
                    doc[0].render(scale=2.6).to_pil().convert('RGB').save(target,quality=97,subsampling=0,optimize=True)
            else:
                from PIL import Image
                Image.open(path).convert('RGB').save(target,quality=97,subsampling=0,optimize=True)
        if name not in self.assets:
            self.assets.append(name)
        return name

    def inline(self, values):
        out = []
        for node in values:
            t, c = node['t'], node.get('c')
            if t == 'Str': out.append(c.replace('\\', '').replace('|', '\\|'))
            elif t in ['Space', 'SoftBreak', 'LineBreak']: out.append(' ')
            elif t in ['Strong', 'Emph', 'Underline', 'Strikeout', 'SmallCaps']:
                mark = '**' if t == 'Strong' else '*' if t == 'Emph' else ''
                out.append(mark + self.inline(c) + mark)
            elif t in ['Superscript', 'Subscript']:
                out.append('$' + ('^' if t == 'Superscript' else '_') + '{' + self.inline(c) + '}$')
            elif t == 'Math':
                expr = re.sub(r'\\label\{[^}]+\}', '', c[1]).strip().replace(r'\bm', r'\boldsymbol').replace(r'\mathds', r'\mathbb')
                expr = expr.replace('|', r'\vert ')
                expr = re.sub(r'\\(?:vspace|hspace)\*?\{[^}]*\}', '', expr)
                if c[0]['t'] == 'DisplayMath':
                    self.equations += 1
                    # Multiline alignment keeps original mathematical expressions
                    # legible within the manuscript column width.
                    if self.name == 'rdt' and r'\mathrm{MSE}' in expr:
                        expr = r'\begin{aligned}\mathcal{L}(\boldsymbol{\theta}) := \mathrm{MSE}\bigl(\boldsymbol{a}_t,\;&f_{\boldsymbol{\theta}}(\ell,\boldsymbol{o}_t,\\ &\sqrt{\bar{\alpha}^{k}}\boldsymbol{a}_t+\sqrt{1-\bar{\alpha}^{k}}\boldsymbol{\epsilon},k)\bigr).\end{aligned}'
                    if self.name == 'pi0' and r'L^\tau' in expr:
                        expr = r'\begin{aligned}L^\tau(\theta)&=\mathbb{E}_{p(\mathbf{A}_t\mid\mathbf{o}_t),\,q(\mathbf{A}_t^\tau\mid\mathbf{A}_t)}\\&\quad\|\mathbf{v}_\theta(\mathbf{A}_t^\tau,\mathbf{o}_t)-\mathbf{u}(\mathbf{A}_t^\tau\mid\mathbf{A}_t)\|^2.\end{aligned}'
                    out.append('\n\n$$\n' + expr + r'\tag{' + str(self.equations) + '}\n$$\n\n')
                else: out.append(' $' + expr.replace('\n',' ') + '$ ')
            elif t == 'Cite':
                labels = [self.citations.get(v['citationId'], v['citationId']) for v in c[0]]
                out.append('[' + ', '.join(labels) + ']' if self.name == 'pi0' else '(' + '; '.join(labels) + ')')
            elif t == 'Link':
                href, title = c[2]
                if href.startswith('#'):
                    out.append(self.labels.get(href[1:], self.inline(c[1]) or href[1:]))
                else: out.append('[' + self.inline(c[1]) + '](' + href + ')')
            elif t == 'Image':
                file = self.image(c[2][0])
                out.append('![' + (self.inline(c[1]) or 'Original figure') + '](assets/' + file + (' "wide"' if c[2][0] in self.wide_files else '') + ')')
            elif t == 'Span': out.append(self.inline(c[1]))
            elif t == 'Code': out.append('`' + c[1] + '`')
            elif t == 'Quoted': out.append('“' + self.inline(c[1]) + '”')
            elif t == 'Note':
                text = self.blocks(c)
                self.notes.append(text)
                out.append('[^paper-' + str(len(self.notes)) + ']')
            elif t == 'RawInline':
                raise ValueError('Unconverted inline: ' + str(c))
        return ''.join(out).replace('\xa0',' ')

    def table(self, c):
        self.tables += 1
        attr, cap, specs, head, bodies, foot = c
        rows = list(head[1])
        for body in bodies: rows += body[2] + body[3]
        rows += foot[1]
        n = len(specs)
        occupied = {}
        grid = []
        for r, row in enumerate(rows):
            values = [''] * n
            x = 0
            for cell in row[1]:
                while (r,x) in occupied and x < n: x += 1
                _, align, rowspan, colspan, blocks = cell
                text = self.blocks(blocks).replace('\n\n',' / ').replace('\n',' ').strip()
                # Nested tabulars contain stacked labels in the source.
                if x < n: values[x] = text
                for dr in range(rowspan):
                    for dc in range(colspan): occupied[r+dr,x+dc] = text
                x += colspan
            for x in range(n):
                if not values[x] and (r,x) in occupied: values[x] = occupied[r,x]
            grid.append(values)
        caption = self.blocks(cap[1]).strip()
        if not caption and self.name=='rdt':caption='Technical specifications.'
        out = ['**Table ' + str(self.tables) + '.** ' + caption]
        if n>8:
            rows=[]
            for values in grid:
                cells=[];col=0
                while col<n:
                    text=values[col];span=1
                    if text:
                        while col+span<n and not values[col+span]:span+=1
                    cells.append({'text':text,**({'colspan':span} if span>1 else {})})
                    col+=span
                rows.append({'header':not values[0].strip(),'cells':cells})
            return '```table\n'+json.dumps({'caption':out[0],'columns':n,'compact':True,'rows':rows},indent=2,ensure_ascii=False)+'\n```'
        # Preserve every value in very wide source tables by repeating the key
        # column across adjacent column groups. All cells remain editable.
        for start in range(1, n, 6):
            cols = [0] + list(range(start, min(n, start+6))) if n > 8 else list(range(n))
            if n > 8: out.append('*Columns ' + str(start+1) + '–' + str(min(n,start+6)) + '*')
            subset = [[row[i] for i in cols] for row in grid]
            if not subset: continue
            out += ['| ' + ' | '.join(subset[0]) + ' |', '| ' + ' | '.join(['---']*len(cols)) + ' |']
            out += ['| ' + ' | '.join(row) + ' |' for row in subset[1:]]
            if n <= 8: break
        return '\n\n'.join(out[:1]) + '\n\n' + '\n'.join(out[1:])

    def blocks(self, nodes):
        out = []
        for node in nodes:
            t, c = node['t'], node.get('c')
            if t in ['Para','Plain']: out.append(self.inline(c))
            elif t == 'Header':
                level, attr, title = c
                text = self.inline(title)
                numbered = 'unnumbered' not in attr[1]
                if not text and self.name == 'pi0': text='Appendix'
                if not self.appendix and ((self.name=='rdt' and text=='Action Chunking Technique') or (self.name=='pi0' and text=='Appendix')):
                    out.append('## References\n\n' + '\n\n'.join('['+str(i)+'] '+v for i,v in self.references))
                    # Let the single-column manuscript continue naturally so a
                    # short bibliography tail cannot become a nearly empty page.
                    if self.name != 'rdt': out.append('<!-- pagebreak -->')
                    self.appendix=True; self.section=0
                if level==1:
                    unnumbered = not numbered or text in ['Acknowledgements','Acknowledgments','Ethics Statement','Reproducibility Statement','Appendix']
                    if not unnumbered:
                        self.section+=1;self.subsection=0
                        num=chr(64+self.section) if self.appendix else str(self.section) if self.name=='rdt' else ['I','II','III','IV','V','VI','VII'][self.section-1]
                        self.labels[attr[0]]=num
                        text=num+'  '+text
                elif level==2 and numbered:
                    self.subsection+=1
                    text=(chr(64+self.subsection) if self.name=='pi0' else (chr(64+self.section) if self.appendix else str(self.section))+'.'+str(self.subsection))+'  '+text
                out.append('#'*min(4,level+1)+' '+text)
            elif t == 'Figure':
                attr, cap, blocks = c
                if not self.figure_depth: self.figures+=1
                ordinal=self.figures
                self.figure_depth+=1
                images=[]
                def collect(nodes):
                    for v in nodes:
                        if isinstance(v,dict):
                            if v.get('t')=='Image':images.append(v)
                            else:
                                for val in v.values():
                                    if isinstance(val,list):collect(val)
                        elif isinstance(v,list):collect(v)
                collect(blocks)
                if not self.figure_depth>1 and len(images)>1:
                    out.append(' '.join(self.inline([v]).replace(' "wide"','').replace(')', ' "width=48%")') for v in images))
                else:out.append(self.blocks(blocks))
                self.figure_depth-=1
                caption=self.blocks(cap[1])
                if caption: out.append(('**Figure '+str(ordinal)+'.** ' if not self.figure_depth else '')+caption)
            elif t == 'Table': out.append(self.table(c))
            elif t == 'Div': out.append(self.blocks(c[1]))
            elif t == 'BlockQuote': out.append('\n'.join('> '+line for line in self.blocks(c).split('\n')))
            elif t in ['BulletList','OrderedList']:
                entries=c if t=='BulletList' else c[1]
                for i,entry in enumerate(entries): out.append(('- ' if t=='BulletList' else str(i+1)+'. ')+self.blocks(entry).replace('\n','\n  '))
            elif t == 'DefinitionList':
                for term,defs in c:out.append('**'+self.inline(term)+'** '+self.blocks([b for definition in defs for b in definition]))
            elif t == 'CodeBlock': out.append('```\n'+c[1]+'\n```')
            elif t == 'HorizontalRule': out.append('---')
            elif t == 'RawBlock': raise ValueError('Unconverted block: '+str(c))
        return '\n\n'.join(s for s in out if s.strip())

    def convert(self, filename):
        source = clean_source((self.root / filename).read_text())
        self.wide_files=set(re.findall(r'\\includegraphics(?:\[[^\]]*\])?\{([^}]+)\}', '\n'.join(m[1] for m in re.findall(r'\\begin\{figure(\*?)\}(.*?)\\end\{figure\*?\}',source,re.S) if m[0]=='*')))
        if self.name=='pi0':self.wide_files.add('figures/teaser_fig.pdf')
        ast = self.parse(source)
        self.equations = 0
        title = self.inline(ast['meta']['title']['c'])
        # Pandoc consumes \maketitle from the paper class as text. The actual
        # title/abstract metadata is used below instead.
        blocks = ast['blocks']
        teaser = []
        if self.name=='pi0':
            start = source.index(r'\captionof{figure}')+len(r'\captionof{figure}')
            caption,_=group_at(source,start)
            teaser=self.parse(r'\begin{document}\begin{figure}\includegraphics{figures/teaser_fig.pdf}\caption{'+caption+r'}\label{fig:teaser}\end{figure}\end{document}')['blocks']
        while blocks and blocks[0]['t'] not in ['Header','Figure'] and 'maketitle' in str(blocks[0]): blocks.pop(0)
        # Register cross references independently of their position in the prose.
        nums=collections.Counter()
        def labels(nodes, depth=0):
            for node in nodes:
                t,c=node['t'],node.get('c')
                if t in ['Figure','Table']:
                    if t=='Table' or not depth: nums[t]+=1
                    if c[0][0]:self.labels[c[0][0]]=str(nums[t])
                    if t=='Figure':labels(c[2],depth+1)
                elif t=='Div':labels(c[1])
        labels(teaser+blocks)
        self.labels['tbl:result']='3'
        self.labels['tab:tech_spec']='6'
        section=0;sub=0;app=False
        for node in blocks:
            if node['t']!='Header':continue
            level,attr,heading_title=node['c'];text=self.inline(heading_title)
            if 'unnumbered' in attr[1]:continue
            if text=='Action Chunking Technique' or not text:app=True;section=0
            if level==1:
                if text in ['Acknowledgements','Acknowledgments','Ethics Statement','Reproducibility Statement'] or not text:continue
                section+=1;sub=0
                num=chr(64+section) if app else str(section) if self.name=='rdt' else ['I','II','III','IV','V','VI','VII'][section-1]
                self.labels[attr[0]]=num
            elif level==2:
                sub+=1
                self.labels[attr[0]]=(chr(64+sub) if self.name=='pi0' else (chr(64+section) if app else str(section))+'.'+str(sub))
        self.labels.update({'fig:toy example a':'2a','fig:toy example b':'2b','eq1':'1','eq2':'2','fig:necessity':'4','app:exp':'H'})
        meta = ast['meta']
        authors = meta.get('author',{})
        if authors.get('t')=='MetaList':
            author=' '.join(self.inline(a['c']) for a in authors['c'])
        else:author=self.inline(authors.get('c',[]))
        abstract=self.blocks(meta.get('abstract',{}).get('c',[]))
        # IEEE's abstract environment is in the body, not the metadata.
        author=author.replace('Anonymous Submission','').replace('**','').strip()
        if self.name=='pi0':author='**Physical Intelligence**  \n'+author.removeprefix('Physical Intelligence').strip()
        result='# '+title.strip()+'\n\n'+author+'\n\n'
        if teaser:result+=self.blocks(teaser)+'\n\n'
        if abstract:result+='## Abstract\n\n'+abstract+'\n\n'
        result+=self.blocks(blocks)
        if self.notes:result+='\n\n'+'\n\n'.join('[^paper-'+str(i+1)+']: '+v for i,v in enumerate(self.notes))
        result=result.replace('\\$','\\$').replace('\\|','\\|')
        (self.output/(self.name+'-reference.md')).write_text(result+'\n')
        return {'figures':self.figures,'tables':self.tables,'equations':self.equations,'references':len(self.references),'assets':self.assets,'characters':len(result),'source':filename,'sourceSha256':digest(self.root/filename)}


if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--pandoc',type=Path,required=True)
    parser.add_argument('--sources',type=Path,required=True)
    args=parser.parse_args()
    output=Path('examples/research-studio');(output/'figures').mkdir(exist_ok=True)
    report={}
    for name,sub,file in [('rdt','rdt','iclr2024_conference.tex'),('pi0','pi0v3','main.tex')]:
        report[name]=Manuscript(name,args.sources/sub,args.pandoc,output).convert(file)
    (output/'manuscript-provenance.json').write_text(json.dumps(report,indent=2,ensure_ascii=False)+'\n')
    print(json.dumps(report,ensure_ascii=False))
