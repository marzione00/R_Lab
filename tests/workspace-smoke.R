# Regressioni R del workbench: eseguire in una sessione di prova.
# Usa soltanto dati sintetici e un file CSV temporaneo.
probe <- data.frame(id=c(250:1, NA_real_), tag=rep("normal",251))
probe$tag[230] <- "needle"
for(j in 3:35) probe[[paste0("c",j)]] <- seq_len(251)
a <- base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-""
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-1L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=FALSE,na.last=TRUE)]
    }
    page<-min(1,max(0,ceiling(length(ids)/100)-1))
    cp<-min(0,max(0,ceiling(columns/30)-1))
    rr<-utils::head(ids[seq_along(ids)>page*100],100)
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*30],30)
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })
stopifnot(a[1]=="100", a[3]=="251", a[4]=="35", a[6]=="1", a[98]=="101")
b <- base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-"NEEDLE"
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-0L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=FALSE,na.last=TRUE)]
    }
    page<-min(0,max(0,ceiling(length(ids)/100)-1))
    cp<-min(1,max(0,ceiling(columns/30)-1))
    rr<-utils::head(ids[seq_along(ids)>page*100],100)
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*30],30)
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })
stopifnot(b[1]=="1",b[2]=="5",b[5]=="1",b[8]=="c31",b[23]=="230")
c <- base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-""
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-1L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=TRUE,na.last=TRUE)]
    }
    page<-min(2,max(0,ceiling(length(ids)/100)-1))
    cp<-min(0,max(0,ceiling(columns/30)-1))
    rr<-utils::head(ids[seq_along(ids)>page*100],100)
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*30],30)
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })
stopifnot(c[1]=="51",tail(c[98:148],1)=="NA")
fn <- base::local({f<-base::get("lm",envir=.GlobalEnv,mode='function'); a<-base::names(base::formals(base::args(f))); base::paste0(a[a!='...'],' = ')})
stopifnot("formula = " %in% fn, "data = " %in% fn)
probe$tag[230] <- "=2+2"
dest <- tempfile(fileext=".csv")
base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-"=2+2"
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-0L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=FALSE,na.last=TRUE)]
    }
    x<-x[ids,,drop=FALSE]
    safe<-function(z) {hit<-!is.na(z)&grepl('^[=+@\t\r-]',z)&!grepl('^-?[0-9]+([.][0-9]+)?([eE][+-]?[0-9]+)?$',z);z[hit]<-paste0("'",z[hit]);z}
    for(j in seq_len(ncol(x))) if(is.character(x[[j]])||is.factor(x[[j]])) x[[j]]<-safe(as.character(x[[j]]))
    names(x)<-safe(names(x))
    utils::write.csv(x,file=dest,row.names=FALSE,na='',fileEncoding='UTF-8')
  })
stopifnot(nrow(read.csv(dest))==1, read.csv(dest)$tag[1]=="'=2+2")
unlink(dest)
empty <- base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-"ABSENT"
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-0L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=FALSE,na.last=TRUE)]
    }
    page<-min(0,max(0,ceiling(length(ids)/100)-1))
    cp<-min(0,max(0,ceiling(columns/30)-1))
    rr<-utils::head(ids[seq_along(ids)>page*100],100)
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*30],30)
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })
stopifnot(empty[1]=="0")
probe <- data.frame()
empty <- base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-""
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-0L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=FALSE,na.last=TRUE)]
    }
    page<-min(0,max(0,ceiling(length(ids)/100)-1))
    cp<-min(0,max(0,ceiling(columns/30)-1))
    rr<-utils::head(ids[seq_along(ids)>page*100],100)
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*30],30)
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })
stopifnot(length(empty)==7)
probe <- 1:205
vector <- base::local({x <- base::get("probe",envir=.GlobalEnv,inherits=FALSE)
    if (is.null(dim(x))) { if(!is.atomic(x)) stop('Oggetto non tabellare'); x<-data.frame(valore=x) }
    if(length(dim(x))!=2L) stop('Sono supportati vettori, matrici e data.frame')
    x<-as.data.frame(x); total<-nrow(x); columns<-ncol(x); ids<-seq_len(total)
    query<-""
    if(nzchar(query) && columns>0L) {
      keep<-rep(FALSE,total)
      for(j in seq_len(columns)) {
        z<-x[[j]]
        z<-if(is.atomic(z)&&is.null(dim(z))) as.character(z) else vapply(seq_len(total),function(i) paste(as.character(if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]),collapse=', '),character(1))
        keep<-keep | (!is.na(z) & grepl(tolower(query),tolower(z),fixed=TRUE))
      }
      ids<-ids[keep]
    }
    sortColumn<-0L
    if(sortColumn>0L && sortColumn<=columns) {
      z<-x[[sortColumn]]
      if(!is.atomic(z)||!is.null(dim(z))) stop('Questa colonna non supporta l’ordinamento')
      ids<-ids[order(z[ids],decreasing=FALSE,na.last=TRUE)]
    }
    page<-min(2,max(0,ceiling(length(ids)/100)-1))
    cp<-min(0,max(0,ceiling(columns/30)-1))
    rr<-utils::head(ids[seq_along(ids)>page*100],100)
    cc<-utils::head(seq_len(columns)[seq_len(columns)>cp*30],30)
    types<-vapply(x[cc],function(z) paste(class(z),collapse='/'),character(1))
    missing<-vapply(x[cc],function(z) as.character(sum(is.na(z))),character(1))
    values<-lapply(x[rr,cc,drop=FALSE],function(z) vapply(seq_along(rr),function(i) {
      value<-if(is.matrix(z)) z[i,,drop=TRUE] else z[[i]]
      substr(paste(as.character(value),collapse=', '),1,500)
    },character(1)))
    c(as.character(c(length(rr),length(cc),total,columns,length(ids),page,cp)),names(x)[cc],types,missing,unlist(values,use.names=FALSE))
  })
stopifnot(vector[1]=="5")
cat("PASS: pagine, filtri globali, colonne, NA, completamento e CSV\n")
