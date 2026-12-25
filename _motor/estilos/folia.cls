% Clase «folia»: documento técnico en LaTeX con los mismos recuadros que un diario de Folia.
% Compila con LuaLaTeX, XeLaTeX o pdfLaTeX.
\NeedsTeXFormat{LaTeX2e}
\ProvidesClass{folia}[2026/12/24 Documentos de Folia]
\DeclareOption*{\PassOptionsToClass{\CurrentOption}{article}}
\ProcessOptions\relax
\LoadClass[11pt,a4paper]{article}

\RequirePackage{iftex}
\RequirePackage[margin=2.6cm,headheight=15pt]{geometry}
\RequirePackage{amsmath,amssymb}
\ifPDFTeX
  \RequirePackage[T1]{fontenc}
  \RequirePackage{lmodern,textcomp}
\else
  \RequirePackage{fontspec}
  \ifLuaTeX
    % Los signos que no tiene Latin Modern se toman de DejaVu en lugar de desaparecer.
    \directlua{luaotfload.add_fallback("foliatexto",{"file:DejaVuSans.ttf:mode=harf;"})}
    \setmainfont{lmroman10-regular.otf}[BoldFont=lmroman10-bold.otf,ItalicFont=lmroman10-italic.otf,BoldItalicFont=lmroman10-bolditalic.otf,RawFeature={fallback=foliatexto}]
    \setsansfont{lmsans10-regular.otf}[BoldFont=lmsans10-bold.otf,ItalicFont=lmsans10-oblique.otf,BoldItalicFont=lmsans10-boldoblique.otf,RawFeature={fallback=foliatexto}]
  \fi
  \setmonofont{DejaVuSansMono.ttf}[Scale=0.82,BoldFont=DejaVuSansMono-Bold.ttf,ItalicFont=DejaVuSansMono-Oblique.ttf,BoldItalicFont=DejaVuSansMono-BoldOblique.ttf]
\fi
\RequirePackage[spanish,es-tabla,es-noshorthands,es-nodecimaldot,es-nolists]{babel}
\RequirePackage{microtype,xcolor,graphicx,float,caption}
\RequirePackage{array,calc,booktabs,longtable,multirow}
\RequirePackage{enumitem,fancyvrb,fvextra,etoolbox}
\RequirePackage[normalem]{ulem}
\RequirePackage{tcolorbox}
\tcbuselibrary{skins,breakable}
\RequirePackage{fancyhdr,titlesec}
\RequirePackage{newunicodechar,needspace}

% Colores. Un archivo folia-colores.tex junto al documento los reemplaza (el motor lo escribe desde paleta.json).
\definecolor{foliapapel}{HTML}{FFFFFF}
\definecolor{foliatexto}{HTML}{33291E}
\definecolor{foliatitulo}{HTML}{33291E}
\definecolor{foliaacento}{HTML}{743727}
\definecolor{foliagris}{HTML}{6B5742}
\definecolor{folialinea}{HTML}{CDBD9A}
\definecolor{foliacuidado}{HTML}{7D5200}
\definecolor{foliapeligro}{HTML}{AB1F1F}
\InputIfFileExists{folia-colores.tex}{}{}
\color{foliatexto}

% Signos frecuentes en documentación técnica, en cualquiera de los tres motores.
\newunicodechar{→}{\ensuremath{\rightarrow}}
\newunicodechar{←}{\ensuremath{\leftarrow}}
\newunicodechar{↑}{\ensuremath{\uparrow}}
\newunicodechar{↓}{\ensuremath{\downarrow}}
\newunicodechar{↔}{\ensuremath{\leftrightarrow}}
\newunicodechar{⇒}{\ensuremath{\Rightarrow}}
\newunicodechar{≤}{\ensuremath{\leq}}
\newunicodechar{≥}{\ensuremath{\geq}}
\newunicodechar{≠}{\ensuremath{\neq}}
\newunicodechar{≈}{\ensuremath{\approx}}
\newunicodechar{✓}{\ensuremath{\checkmark}}
\newunicodechar{☐}{\ensuremath{\square}}
\newcommand{\folia@marca}[1]{\raisebox{-0.05ex}{\tikz{#1}}}
\newunicodechar{●}{\folia@marca{\fill[foliaacento](0,0)circle(0.6ex);}}
\newunicodechar{○}{\folia@marca{\draw[foliaacento,line width=0.12ex,dash pattern=on 0.35ex off 0.25ex](0,0)circle(0.55ex);}}
\newunicodechar{◐}{\folia@marca{\draw[foliaacento,line width=0.12ex](0,0)circle(0.55ex);\fill[foliaacento](0,0.55ex)arc(90:270:0.55ex)--cycle;}}

% Composición
\setlength{\parindent}{0pt}
\setlength{\parskip}{0.6em plus 0.1em minus 0.1em}
\setlist{topsep=0.2em,itemsep=0.25em,parsep=0.2em}
\linespread{1.06}
\emergencystretch=9em % una ruta o un comando largo pasa entero a la línea siguiente
\setcounter{secnumdepth}{2}
\setcounter{tocdepth}{2}
\captionsetup{font=small,labelfont=bf,labelsep=period}
\titleformat*{\section}{\normalfont\Large\bfseries\color{foliatitulo}}
\titleformat*{\subsection}{\normalfont\large\bfseries\color{foliatitulo}}
\titleformat*{\subsubsection}{\normalfont\normalsize\bfseries\color{foliatitulo}}
\titlespacing*{\section}{0pt}{2.2em plus 0.4em}{0.7em}
\titlespacing*{\subsection}{0pt}{1.5em plus 0.3em}{0.4em}
\titlespacing*{\subsubsection}{0pt}{1.1em plus 0.2em}{0.2em}
\widowpenalty=10000
\clubpenalty=10000

% Un título o una tabla no empiezan al pie de la página si no cabe al menos el comienzo de su contenido.
\pretocmd{\section}{\Needspace{14\baselineskip}}{}{}
\pretocmd{\subsection}{\Needspace{10\baselineskip}}{}{}
\pretocmd{\subsubsection}{\Needspace{8\baselineskip}}{}{}
\BeforeBeginEnvironment{longtable}{\par\Needspace{6\baselineskip}}

% Índice con sitio para números de dos cifras.
\patchcmd{\l@section}{1.5em}{2.1em}{}{}
\renewcommand*{\l@subsection}{\@dottedtocline{2}{2.1em}{2.8em}}

% Código: \begin{Verbatim}[label=Terminal] … \end{Verbatim}
\fvset{fontsize=\small,breaklines=true,breakanywhere=true,breaksymbolleft={},frame=lines,rulecolor=\color{foliagris},framesep=2.2mm,labelposition=topline,numbersep=6pt}

% Recuadros: color del borde, rótulo y color que tiñe el fondo
\newtcolorbox{folia@caja}[3]{enhanced,breakable,lines before break=4,frame hidden,boxrule=0pt,arc=0pt,colback=#3!9!foliapapel,coltext=foliatexto,borderline west={2.2pt}{0pt}{#1},left=9pt,right=8pt,top=5pt,bottom=5pt,before skip=0.8em,after skip=0.9em,before upper={\setlength{\parskip}{0.4em}{\small\sffamily\bfseries\color{#1}#2}\par}}
\newenvironment{aviso}{\begin{folia@caja}{foliaacento}{Aviso}{foliagris}}{\end{folia@caja}}
\newenvironment{precaucion}{\begin{folia@caja}{foliacuidado}{Precaución}{foliacuidado}}{\end{folia@caja}}
\newenvironment{alerta}{\begin{folia@caja}{foliapeligro}{Alerta}{foliapeligro}}{\end{folia@caja}}
% Dónde se hace un paso, cuánto tarda y si es opcional: «Tu equipo · 5 min · Opcional».
\newenvironment{contexto}{\par\small\sffamily\color{foliagris}}{\par\nobreak}
\newenvironment{entradilla}{\par\color{foliagris}\itshape}{\par}
\newenvironment{nota}{\par\begin{list}{}{\leftmargin=1.2em\rightmargin=1.2em\topsep=0.3em}\item\relax\small\itshape}{\end{list}}
\newenvironment{leyenda}{\par\small\color{foliagris}\setlength{\parskip}{0.15em}}{\par\medskip}
\newenvironment{comprobacion}{\begin{tcolorbox}[breakable,lines before break=4,colback=foliapapel,coltext=foliatexto,colframe=folialinea,boxrule=0.5pt,arc=1pt,left=9pt,right=8pt,top=5pt,bottom=5pt,before skip=0.8em,after skip=0.9em]\setlist[itemize]{label=$\square$,leftmargin=1.5em}}{\end{tcolorbox}}
\newenvironment{cierre}{\par\Needspace{4\baselineskip}\medskip{\color{folialinea}\hrule}\nobreak\medskip\nobreak}{\par}

% Órdenes que escribe Pandoc
\providecommand{\tightlist}{\setlength{\itemsep}{0.1em}\setlength{\parskip}{0pt}}
\newcommand*\pandocbounded[1]{\sbox0{#1}\ifdim\wd0>\linewidth\resizebox{\linewidth}{!}{\usebox0}\else\usebox0\fi}
\newlength{\cslhangindent}\setlength{\cslhangindent}{1.5em}
\newenvironment{CSLReferences}[2]{\begin{list}{}{\leftmargin=\cslhangindent\itemindent=-\cslhangindent\itemsep=#2\baselineskip}}{\end{list}}
\providecommand{\st}[1]{\sout{#1}}

% Encabezados
\pagestyle{fancy}
\fancyhf{}
\renewcommand{\headrulewidth}{0.4pt}
\fancyhead[L]{\small\nouppercase{\leftmark}}
\fancyhead[R]{\small\folia@cabecera}
\fancyfoot[C]{\small\thepage}
\newcommand{\folia@cabecera}{\ifdefempty{\folia@subtitulo}{\@title}{\folia@subtitulo}}

% Título. El resumen, el índice y los saltos de página se escriben en el documento.
\newcommand{\folia@subtitulo}{}
\newcommand{\subtitle}[1]{\renewcommand{\folia@subtitulo}{#1}}
\author{}
\date{}
\renewcommand{\maketitle}{%
  \thispagestyle{empty}\vspace*{0.13\textheight}%
  \ifdefempty{\@author}{}{{\large\def\and{\unskip\ \textperiodcentered\ \ignorespaces}\@author\par}\vspace{0.7em}}%
  {\color{foliaacento}\rule{\textwidth}{1.2pt}\par}\vspace{0.8em}%
  {\raggedright\huge\bfseries\color{foliatitulo}\@title\par}%
  \ifdefempty{\folia@subtitulo}{}{\vspace{0.5em}{\Large\folia@subtitulo\par}}%
  \vspace{0.7em}{\color{foliaacento}\rule{\textwidth}{0.4pt}\par}%
  \ifdefempty{\@date}{}{\vspace{0.4em}{\@date\par}}%
  \vspace{2em}}
\renewenvironment{abstract}{\par{\sffamily\bfseries\color{foliagris}Resumen\par}\vspace{0.2em}}{\par}

\RequirePackage[unicode,colorlinks,allcolors=foliaacento,bookmarksnumbered]{hyperref}
\RequirePackage{bookmark}
